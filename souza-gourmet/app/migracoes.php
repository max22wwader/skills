<?php
/**
 * Migrações versionadas do banco. O esquema base (schema.sql) corresponde à versão 1.
 * Cada arquivo app/migracoes/NNN_nome.php devolve uma função fn(Migrador $m) que só ACRESCENTA estrutura
 * (tabelas, colunas, índices, regras) sem apagar dados. As operações conferem o que já existe antes de agir,
 * de modo que uma migração interrompida pode ser executada novamente com segurança.
 * Antes de aplicar migrações num banco com dados, é feito um backup completo (ver backup.php).
 */
declare(strict_types=1);

/** Texto para endereço (slug): minúsculas, sem acentos, com hífens. */
function gerarSlug(string $s): string {
  $s = mb_strtolower(trim($s));
  $s = strtr($s, ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','ê'=>'e','è'=>'e','ë'=>'e','í'=>'i','î'=>'i','ì'=>'i','ï'=>'i',
    'ó'=>'o','ô'=>'o','õ'=>'o','ò'=>'o','ö'=>'o','ú'=>'u','û'=>'u','ù'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
  $s = trim(preg_replace('/[^a-z0-9]+/', '-', $s), '-');
  return substr($s ?: 'loja', 0, 60);
}

/** Estrutura da tabela de histórico de backups (usada pela migração 002 e pelo backup pré-migração). */
function ddlBackups(): string {
  return "id CHAR(36) NOT NULL PRIMARY KEY, arquivo VARCHAR(190) NOT NULL, tipo VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL, tamanho BIGINT NULL, sha256 CHAR(64) NULL, contagens LONGTEXT NULL,
    verificacao VARCHAR(255) NULL, copia_externa VARCHAR(500) NULL, erro TEXT NULL, usuario_id CHAR(36) NULL,
    iniciado_em DATETIME NOT NULL, concluido_em DATETIME NULL, verificado_em DATETIME NULL, removido_em DATETIME NULL,
    UNIQUE KEY bkp_arq_uk (arquivo), KEY bkp_idx (status, iniciado_em),
    CONSTRAINT ck_bkp CHECK (tipo IN ('automatico','manual','pre_migracao','pre_restauracao','pre_atualizacao') AND status IN ('em_andamento','verificado','integro','falhou'))";
}

final class Migrador {
  public function __construct(public PDO $pdo) {}

  public function existeTabela(string $t): bool {
    $st = $this->pdo->prepare('SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?');
    $st->execute([$t]);
    return (bool)$st->fetchColumn();
  }
  public function existeColuna(string $t, string $c): bool {
    $st = $this->pdo->prepare('SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?');
    $st->execute([$t, $c]);
    return (bool)$st->fetchColumn();
  }
  public function existeRestricao(string $t, string $nome): bool {
    $st = $this->pdo->prepare('SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = DATABASE() AND table_name = ? AND constraint_name = ?');
    $st->execute([$t, $nome]);
    return (bool)$st->fetchColumn();
  }
  public function existeIndice(string $t, string $nome): bool {
    $st = $this->pdo->prepare('SELECT 1 FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?');
    $st->execute([$t, $nome]);
    return (bool)$st->fetchColumn();
  }
  public function sql(string $sql): void { $this->pdo->exec($sql); }
  public function tabela(string $nome, string $definicao): void {
    if (!$this->existeTabela($nome)) $this->sql("CREATE TABLE `$nome` ($definicao) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
  }
  public function coluna(string $t, string $c, string $def): void {
    if (!$this->existeColuna($t, $c)) $this->sql("ALTER TABLE `$t` ADD COLUMN `$c` $def");
  }
  /** Amplia uma coluna (somente aumentos de tamanho, sem perda de dados). */
  public function ampliarColuna(string $t, string $c, int $tamanho, string $def): void {
    $st = $this->pdo->prepare('SELECT character_maximum_length FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?');
    $st->execute([$t, $c]);
    $atual = (int)$st->fetchColumn();
    if ($atual > 0 && $atual < $tamanho) $this->sql("ALTER TABLE `$t` MODIFY COLUMN `$c` $def");
  }
  public function indice(string $t, string $nome, string $def): void {
    if (!$this->existeIndice($t, $nome)) $this->sql("ALTER TABLE `$t` ADD $def");
  }
  public function chaveEstrangeira(string $t, string $nome, string $def): void {
    if (!$this->existeRestricao($t, $nome)) $this->sql("ALTER TABLE `$t` ADD CONSTRAINT `$nome` $def");
  }
  /** Troca uma regra CHECK (por exemplo, para aceitar um novo status) mantendo o nome. */
  public function trocarCheck(string $t, string $nome, string $expr): void {
    if ($this->existeRestricao($t, $nome)) $this->sql("ALTER TABLE `$t` DROP CONSTRAINT `$nome`");
    $this->sql("ALTER TABLE `$t` ADD CONSTRAINT `$nome` CHECK ($expr)");
  }
}

/** Lista as migrações disponíveis: [versão => arquivo]. */
function migracoesDisponiveis(): array {
  $m = [];
  foreach (glob(__DIR__ . '/migracoes/*.php') ?: [] as $arq) {
    if (preg_match('/^(\d+)_/', basename($arq), $x)) $m[(int)$x[1]] = $arq;
  }
  ksort($m);
  return $m;
}
function versaoMaisRecente(): int { $m = migracoesDisponiveis(); return $m ? max(array_keys($m)) : 1; }

function versaoAtualBanco(PDO $pdo): int {
  $v = $pdo->query("SELECT valor FROM sistema WHERE chave = 'versao_esquema'")->fetchColumn();
  return $v === false ? 0 : (int)$v;
}

/** Há dados de negócio no banco? (decide se é preciso backup antes de migrar) */
function bancoTemDados(PDO $pdo): bool {
  return (bool)$pdo->query('SELECT 1 FROM confeitarias LIMIT 1')->fetchColumn();
}

/**
 * Aplica as migrações pendentes. $antes é chamado uma vez, antes da primeira migração, quando há dados
 * (usado para gerar o backup de segurança). Retorna mensagens do que foi feito.
 */
function aplicarMigracoes(PDO $pdo, ?callable $antes = null): array {
  $msgs = [];
  $atual = versaoAtualBanco($pdo);
  $pendentes = array_filter(migracoesDisponiveis(), fn($v) => $v > $atual, ARRAY_FILTER_USE_KEY);
  if (!$pendentes) return $msgs;
  if ($antes && bancoTemDados($pdo)) $msgs[] = $antes();
  $m = new Migrador($pdo);
  foreach ($pendentes as $versao => $arq) {
    $fn = require $arq;
    $fn($m);
    $pdo->prepare("INSERT INTO sistema (chave, valor) VALUES ('versao_esquema', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)")->execute([(string)$versao]);
    $msgs[] = 'Migração ' . basename($arq, '.php') . ' aplicada.';
  }
  return $msgs;
}

/**
 * Chamado pela API: se houver migração pendente, aplica (com backup prévio) sob trava do MySQL,
 * para que duas requisições simultâneas não migrem ao mesmo tempo.
 */
function garantirMigracoes(): void {
  $pdo = Db::pdo();
  if (versaoAtualBanco($pdo) >= versaoMaisRecente()) return;
  if (!(int)$pdo->query("SELECT GET_LOCK('vdc_migracao', 60)")->fetchColumn()) erro(503, 'Atualização do banco em andamento. Tente novamente em instantes.');
  try {
    $msgs = aplicarMigracoes($pdo, fn() => 'Backup de segurança: ' . executarBackup('pre_migracao')['arquivo']);
    if ($msgs) error_log('[migracoes] ' . implode(' | ', $msgs));
  } finally {
    $pdo->query("SELECT RELEASE_LOCK('vdc_migracao')");
  }
}
