<?php
/**
 * Backup completo da instalação (banco de dados + arquivos enviados), criptografado e verificado.
 *
 * Formato do arquivo (.vdcbak):
 *   cabeçalho "VDCBKP01" + 1 byte de opções (1 = compactado) + 8 bytes de identificação da chave
 *   blocos: [4 bytes tamanho][12 bytes IV][16 bytes TAG][dados cifrados com AES-256-GCM]
 *   Cada bloco autentica o seu número e se é o último (detecta troca de ordem e arquivo cortado).
 * Conteúdo (depois de decifrado) — registros: [1 byte tipo][2 bytes tamanho do nome][nome][4 bytes tamanho][dados]
 *   Q = comando SQL; F = pedaço de arquivo enviado (nome = caminho relativo); M = manifesto JSON (último registro).
 *
 * Segurança: arquivos fora da pasta pública, criptografados com chave guardada fora do banco, acesso só do
 * administrador principal, verificação por restauração de teste num banco temporário antes de aceitar o backup,
 * retenção só depois de validar o novo, registro de downloads e restaurações na auditoria.
 */
declare(strict_types=1);

const BKP_MAGICO = 'VDCBKP01';
const BKP_BLOCO = 1048576; // 1 MB de dados por bloco
const BKP_TABELAS_EXCLUIDAS = ['backups']; // o histórico de backups reflete os arquivos em disco: não é restaurado
/** Tabelas que ficam fora do backup/restauração: o histórico de backups e as da plataforma de atualizações
 *  (pacotes e versões do programa têm controle próprio; restaurar dados nunca apaga o histórico de atualizações). */
function tabelaForaDoBackup(string $t): bool { return in_array($t, BKP_TABELAS_EXCLUIDAS, true) || str_starts_with($t, 'plataforma_'); }

// ===================================================================== configuração
function pastaBackups(): string {
  $cfg = getenv('VDC_BACKUP_DIR') ?: (config()['backup_dir'] ?? '');
  $dir = $cfg !== '' ? $cfg : dirname(RAIZ_APP, 3) . DIRECTORY_SEPARATOR . 'vdc-backups';
  if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
    // Sem permissão fora da pasta do sistema: usa app/backups (bloqueada pelo .htaccess de app/)
    $dir = RAIZ_APP . DIRECTORY_SEPARATOR . 'backups';
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) throw new RuntimeException('Não foi possível criar a pasta de backups.');
  }
  // Proteções extras caso a pasta acabe dentro de uma área pública
  if (!is_file("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "Require all denied\n");
  if (!is_file("$dir/index.html")) @file_put_contents("$dir/index.html", '');
  return realpath($dir) ?: $dir;
}

/** A pasta está dentro da pasta pública do servidor web? (aviso no painel) */
function backupNaPastaPublica(string $dir): bool {
  $raizWeb = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: '';
  if ($raizWeb === '') $raizWeb = realpath(dirname(RAIZ_APP, 2)) ?: '';
  return $raizWeb !== '' && str_starts_with(str_replace('\\', '/', $dir) . '/', str_replace('\\', '/', $raizWeb) . '/');
}

/** Chave de 32 bytes: config.php ('chave_backup', base64) ou app/chave-backup.php gerada na primeira vez. */
function chaveBackup(): string {
  $b64 = config()['chave_backup'] ?? '';
  if ($b64 === '') {
    $arq = getenv('VDC_CHAVE_BACKUP_ARQUIVO') ?: RAIZ_APP . '/chave-backup.php';
    if (!is_file($arq)) {
      $nova = base64_encode(random_bytes(32));
      $php = "<?php\n// Chave dos backups criptografados. GUARDE UMA CÓPIA EM LOCAL SEGURO (fora deste computador):\n// sem ela os backups não podem ser restaurados. Não compartilhe.\nreturn '$nova';\n";
      if (file_put_contents($arq, $php, LOCK_EX) === false) throw new RuntimeException('Não foi possível gravar a chave de backup em ' . $arq);
      @chmod($arq, 0600);
    }
    $b64 = require $arq;
  }
  $k = base64_decode((string)$b64, true);
  if ($k === false || strlen($k) !== 32) throw new RuntimeException('Chave de backup inválida (esperado base64 de 32 bytes).');
  return $k;
}
function idChave(string $k): string { return substr(hash('sha256', 'vdc-backup-id' . $k, true), 0, 8); }

function opcaoSistema(string $chave, ?string $padrao = null): ?string {
  $v = Db::valor('SELECT valor FROM sistema WHERE chave = :c', ['c' => $chave]);
  return $v === null ? $padrao : (string)$v;
}
function gravarOpcaoSistema(string $chave, string $valor): void {
  Db::exec('INSERT INTO sistema (chave, valor) VALUES (:c, :v) ON DUPLICATE KEY UPDATE valor = VALUES(valor)', ['c' => $chave, 'v' => $valor]);
}
function configBackup(): array {
  return [
    'ativo' => opcaoSistema('backup_ativo', '1') === '1',
    'dia_semana' => (int)opcaoSistema('backup_dia', '0'),
    'hora' => opcaoSistema('backup_hora', '03:00'),
    'retencao' => max(1, (int)opcaoSistema('backup_retencao', '8')),
  ];
}

/** Nova conexão própria (o backup não usa a transação da requisição). */
function conexaoBackup(?string $banco = null): PDO {
  $c = config()['db'];
  $dsn = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $c['host'], $c['porta'] ?? 3306) . ($banco !== null ? ';dbname=' . $banco : '');
  $pdo = new PDO($dsn, $c['usuario'], $c['senha'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci, time_zone = '+00:00', SESSION lock_wait_timeout = 60");
  return $pdo;
}
function nomeBanco(): string { return (string)config()['db']['nome']; }

// ===================================================================== escrita/leitura cifrada
final class EscritorCifrado {
  private $h;
  private string $buf = '';
  private int $n = 0;
  private bool $gz;
  public function __construct(string $arquivo, private string $chave) {
    $this->h = fopen($arquivo, 'xb') ?: throw new RuntimeException('Não foi possível criar ' . $arquivo);
    $this->gz = function_exists('gzcompress');
    fwrite($this->h, BKP_MAGICO . chr($this->gz ? 1 : 0) . idChave($chave));
  }
  public function escrever(string $s): void {
    $this->buf .= $s;
    while (strlen($this->buf) >= BKP_BLOCO) { $this->bloco(substr($this->buf, 0, BKP_BLOCO), false); $this->buf = substr($this->buf, BKP_BLOCO); }
  }
  public function registro(string $tipo, string $nome, string $dados): void {
    $this->escrever($tipo . pack('n', strlen($nome)) . $nome . pack('N', strlen($dados)) . $dados);
  }
  private function bloco(string $dados, bool $final): void {
    if ($this->gz) $dados = gzcompress($dados, 6);
    $iv = random_bytes(12);
    $tag = '';
    $ct = openssl_encrypt($dados, 'aes-256-gcm', $this->chave, OPENSSL_RAW_DATA, $iv, $tag, 'VDC|' . $this->n++ . '|' . ($final ? 1 : 0), 16);
    if ($ct === false) throw new RuntimeException('Falha ao criptografar o backup.');
    fwrite($this->h, pack('N', strlen($ct)) . $iv . $tag . $ct);
  }
  public function fechar(): void {
    $this->bloco($this->buf, true);
    $this->buf = '';
    fflush($this->h);
    fclose($this->h);
  }
}

/** Lê o arquivo cifrado devolvendo os registros um a um (gerador). Lança exceção se algo não conferir. */
function lerRegistrosBackup(string $arquivo, string $chave): Generator {
  $h = fopen($arquivo, 'rb') ?: throw new RuntimeException('Arquivo de backup não encontrado.');
  try {
    $cab = fread($h, 17);
    if (strlen($cab) !== 17 || substr($cab, 0, 8) !== BKP_MAGICO) throw new RuntimeException('Arquivo não é um backup do Souza Gourmet.');
    $gz = ord($cab[8]) === 1;
    if (!hash_equals(substr($cab, 9, 8), idChave($chave))) throw new RuntimeException('Este backup foi criado com outra chave de criptografia.');
    $buf = '';
    $n = 0;
    $final = false;
    while (!$final) {
      $t = fread($h, 4);
      if (strlen($t) !== 4) throw new RuntimeException('Arquivo de backup incompleto (cortado).');
      $len = unpack('N', $t)[1];
      if ($len > BKP_BLOCO * 2 + 1024) throw new RuntimeException('Bloco de backup inválido.');
      $iv = fread($h, 12); $tag = fread($h, 16); $ct = $len ? fread($h, $len) : '';
      if (strlen($iv) !== 12 || strlen($tag) !== 16 || strlen($ct) !== $len) throw new RuntimeException('Arquivo de backup incompleto (cortado).');
      $pt = false;
      foreach ([0, 1] as $f) { // descobre se é o bloco final pela autenticação
        $pt = openssl_decrypt($ct, 'aes-256-gcm', $chave, OPENSSL_RAW_DATA, $iv, $tag, 'VDC|' . $n . '|' . $f);
        if ($pt !== false) { $final = $f === 1; break; }
      }
      if ($pt === false) throw new RuntimeException('Backup corrompido ou alterado (falha na autenticação do bloco ' . ($n + 1) . ').');
      $n++;
      if ($gz) { $pt = @gzuncompress($pt); if ($pt === false) throw new RuntimeException('Backup corrompido (descompactação).'); }
      $buf .= $pt;
      // extrai registros completos
      $pos = 0;
      while (true) {
        if (strlen($buf) - $pos < 3) break;
        $ln = unpack('n', substr($buf, $pos + 1, 2))[1];
        if (strlen($buf) - $pos < 3 + $ln + 4) break;
        $ld = unpack('N', substr($buf, $pos + 3 + $ln, 4))[1];
        if (strlen($buf) - $pos < 7 + $ln + $ld) break;
        yield [$buf[$pos], substr($buf, $pos + 3, $ln), substr($buf, $pos + 7 + $ln, $ld)];
        $pos += 7 + $ln + $ld;
      }
      $buf = substr($buf, $pos);
    }
    if (fread($h, 1) !== '' ) throw new RuntimeException('Dados extras após o fim do backup.');
    if ($buf !== '') throw new RuntimeException('Backup incompleto (registro cortado).');
  } finally {
    fclose($h);
  }
}

// ===================================================================== geração
function chavesPrimarias(PDO $pdo, string $tabela): array {
  $st = $pdo->prepare("SELECT column_name FROM information_schema.key_column_usage WHERE table_schema = DATABASE() AND table_name = ? AND constraint_name = 'PRIMARY' ORDER BY ordinal_position");
  $st->execute([$tabela]);
  return $st->fetchAll(PDO::FETCH_COLUMN);
}

/** Escreve o banco inteiro (estrutura + dados) e os arquivos enviados. Devolve o manifesto. */
function escreverConteudoBackup(EscritorCifrado $w, PDO $pdo): array {
  $hashSql = hash_init('sha256');
  $nSql = 0;
  $q = function (string $sql) use ($w, $hashSql, &$nSql) { $w->registro('Q', '', $sql); hash_update($hashSql, $sql . "\n"); $nSql++; };
  $q('SET FOREIGN_KEY_CHECKS = 0');
  $q("SET time_zone = '+00:00'");
  $contagens = [];
  $objs = $pdo->query('SHOW FULL TABLES')->fetchAll(PDO::FETCH_NUM);
  $tabelas = array_values(array_filter(array_map(fn($r) => $r[1] === 'BASE TABLE' ? $r[0] : null, $objs)));
  $visoes = array_values(array_filter(array_map(fn($r) => $r[1] === 'VIEW' ? $r[0] : null, $objs)));
  sort($tabelas);
  foreach ($tabelas as $t) {
    if (tabelaForaDoBackup($t) || !preg_match('/^[a-z0-9_]+$/', $t)) continue;
    $criar = $pdo->query("SHOW CREATE TABLE `$t`")->fetch(PDO::FETCH_NUM)[1];
    $q("DROP TABLE IF EXISTS `$t`");
    $q($criar);
    $pk = chavesPrimarias($pdo, $t);
    $ordem = $pk ? implode(', ', array_map(fn($c) => "`$c`", $pk)) : '1';
    $total = 0;
    for ($off = 0; ; $off += 500) {
      $linhas = $pdo->query("SELECT * FROM `$t` ORDER BY $ordem LIMIT 500 OFFSET $off")->fetchAll(PDO::FETCH_ASSOC);
      if (!$linhas) break;
      $cols = '`' . implode('`, `', array_keys($linhas[0])) . '`';
      $vals = [];
      foreach ($linhas as $l) $vals[] = '(' . implode(', ', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote((string)$v), $l)) . ')';
      $q("INSERT INTO `$t` ($cols) VALUES " . implode(",\n", $vals));
      $total += count($linhas);
      if (count($linhas) < 500) break;
    }
    $contagens[$t] = $total;
  }
  foreach ($visoes as $v) {
    $def = $pdo->query("SHOW CREATE VIEW `$v`")->fetch(PDO::FETCH_NUM)[1];
    $def = preg_replace('/\sDEFINER=`[^`]*`@`[^`]*`/', '', $def);
    $def = preg_replace('/\sSQL SECURITY DEFINER/', '', $def);
    $def = str_replace('`' . nomeBanco() . '`.', '', $def);
    $q("DROP VIEW IF EXISTS `$v`");
    $q($def);
  }
  $q('SET FOREIGN_KEY_CHECKS = 1');
  // Arquivos enviados (fotos, comprovantes)
  $arquivos = [];
  $raiz = pastaUploads();
  if (is_dir($raiz)) {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($raiz, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
      if (!$f->isFile()) continue;
      $rel = str_replace('\\', '/', substr($f->getPathname(), strlen($raiz) + 1));
      if (str_starts_with($rel, '.')) continue; // cópias guardadas de restaurações anteriores (.antes_restauracao_*)
      $h = fopen($f->getPathname(), 'rb');
      $hh = hash_init('sha256');
      $tam = 0;
      $w->registro('F', $rel, ''); // garante o registro mesmo para arquivo vazio
      while (!feof($h)) {
        $pedaco = fread($h, 524288);
        if ($pedaco === false || $pedaco === '') break;
        $w->registro('F', $rel, $pedaco);
        hash_update($hh, $pedaco);
        $tam += strlen($pedaco);
      }
      fclose($h);
      $arquivos[$rel] = ['tamanho' => $tam, 'sha256' => hash_final($hh)];
    }
  }
  return [
    'formato' => 1, 'sistema' => 'Souza Gourmet', 'criado_em' => gmdate('c'), 'banco' => nomeBanco(),
    'versao_esquema' => (int)$pdo->query("SELECT valor FROM sistema WHERE chave = 'versao_esquema'")->fetchColumn(),
    'comandos_sql' => $nSql, 'sha256_sql' => hash_final($hashSql), 'contagens' => $contagens, 'arquivos' => $arquivos,
  ];
}

/**
 * Gera um backup completo e o verifica. Nunca sobrescreve arquivos existentes; a retenção só remove
 * backups antigos depois que o novo for validado. Devolve o registro do backup.
 */
function executarBackup(string $tipo, ?string $usuarioId = null): array {
  @set_time_limit(0);
  $chave = chaveBackup();
  $dir = pastaBackups();
  $ctl = conexaoBackup(nomeBanco()); // registros de controle (fora da transação da requisição)
  (new Migrador($ctl))->tabela('backups', ddlBackups()); // existe mesmo antes da migração 002 (backup pré-migração)
  $id = uuid();
  $nome = 'vdc-' . gmdate('Ymd-His') . '-' . $tipo . '-' . substr($id, 0, 8) . '.vdcbak';
  $ctl->prepare("INSERT INTO backups (id, arquivo, tipo, status, usuario_id, iniciado_em) VALUES (?, ?, ?, 'em_andamento', ?, UTC_TIMESTAMP())")
      ->execute([$id, $nome, $tipo, $usuarioId]);
  $caminho = $dir . DIRECTORY_SEPARATOR . $nome;
  try {
    $pdo = conexaoBackup(nomeBanco());
    $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT'); // fotografia consistente do banco
    $w = new EscritorCifrado($caminho . '.parcial', $chave);
    $manifesto = escreverConteudoBackup($w, $pdo);
    $w->registro('M', 'manifesto.json', json_encode($manifesto, JSON_UNESCAPED_UNICODE));
    $w->fechar();
    $pdo->exec('COMMIT');
    if (!rename($caminho . '.parcial', $caminho)) throw new RuntimeException('Não foi possível finalizar o arquivo de backup.');
    $sha = hash_file('sha256', $caminho);
    $ctl->prepare('UPDATE backups SET tamanho = ?, sha256 = ?, contagens = ?, concluido_em = UTC_TIMESTAMP() WHERE id = ?')
        ->execute([filesize($caminho), $sha, json_encode($manifesto['contagens']), $id]);
    // Verificação: decifra, confere os hashes e restaura num banco temporário comparando as contagens
    [$status, $texto] = verificarArquivoBackup($caminho, $chave);
    $ctl->prepare('UPDATE backups SET status = ?, verificacao = ?, verificado_em = UTC_TIMESTAMP() WHERE id = ?')->execute([$status, $texto, $id]);
    $externo = copiarBackupExterno($caminho);
    if ($externo !== null) $ctl->prepare('UPDATE backups SET copia_externa = ? WHERE id = ?')->execute([$externo, $id]);
    aplicarRetencao($ctl);
  } catch (Throwable $e) {
    @unlink($caminho . '.parcial');
    $ctl->prepare("UPDATE backups SET status = 'falhou', erro = ?, concluido_em = COALESCE(concluido_em, UTC_TIMESTAMP()) WHERE id = ?")
        ->execute([mb_substr($e->getMessage(), 0, 2000), $id]);
    error_log('[backup] ' . $e->getMessage());
    throw new RuntimeException('O backup falhou: ' . $e->getMessage(), 0, $e);
  }
  return $ctl->query("SELECT * FROM backups WHERE id = " . $ctl->quote($id))->fetch();
}

/** Lê e confere o arquivo inteiro. Devolve [manifesto, comandos SQL (gerador não é reutilizável, então lista de offsets não é usada)]. */
function conferirIntegridade(string $arquivo, string $chave, ?callable $aoComando = null, ?callable $aoArquivo = null): array {
  $hashSql = hash_init('sha256');
  $hashArq = [];
  $tamArq = [];
  $manifesto = null;
  foreach (lerRegistrosBackup($arquivo, $chave) as [$tipo, $nome, $dados]) {
    if ($manifesto !== null) throw new RuntimeException('Registros após o manifesto.');
    if ($tipo === 'Q') { hash_update($hashSql, $dados . "\n"); if ($aoComando) $aoComando($dados); }
    elseif ($tipo === 'F') {
      if (str_contains($nome, '..') || str_starts_with($nome, '/') || preg_match('/^[A-Za-z]:/', $nome)) throw new RuntimeException('Caminho de arquivo inválido no backup.');
      $hashArq[$nome] ??= hash_init('sha256');
      hash_update($hashArq[$nome], $dados);
      $tamArq[$nome] = ($tamArq[$nome] ?? 0) + strlen($dados);
      if ($aoArquivo) $aoArquivo($nome, $dados);
    } elseif ($tipo === 'M') $manifesto = json_decode($dados, true);
    else throw new RuntimeException('Registro desconhecido no backup.');
  }
  if (!is_array($manifesto)) throw new RuntimeException('Backup sem manifesto (incompleto).');
  if (!hash_equals((string)$manifesto['sha256_sql'], hash_final($hashSql))) throw new RuntimeException('Os dados do banco no backup não conferem com o manifesto.');
  foreach ($manifesto['arquivos'] as $nome => $info) {
    if (!isset($hashArq[$nome]) || $tamArq[$nome] !== $info['tamanho'] || !hash_equals($info['sha256'], hash_final($hashArq[$nome]))) {
      throw new RuntimeException('O arquivo ' . $nome . ' do backup não confere.');
    }
  }
  return $manifesto;
}

/** Restaura os comandos num banco temporário e compara as contagens. Devolve [status, descrição]. */
function verificarArquivoBackup(string $arquivo, string $chave): array {
  $temp = substr(nomeBanco(), 0, 40) . '_vdcverif_' . bin2hex(random_bytes(3));
  $srv = conexaoBackup();
  try {
    $srv->exec("CREATE DATABASE `$temp` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  } catch (PDOException $e) {
    // Sem permissão para criar bancos: confere só a integridade criptográfica
    $m = conferirIntegridade($arquivo, $chave);
    return ['integro', 'Integridade conferida (' . array_sum($m['contagens']) . ' registros). Teste de restauração não executado: o usuário do MySQL não pode criar bancos temporários.'];
  }
  try {
    $db = conexaoBackup($temp);
    $m = conferirIntegridade($arquivo, $chave, fn(string $sql) => $db->exec($sql));
    foreach ($m['contagens'] as $t => $n) {
      $real = (int)$db->query("SELECT count(*) FROM `$t`")->fetchColumn();
      if ($real !== (int)$n) throw new RuntimeException("Contagem divergente na tabela $t ($real de $n).");
    }
    return ['verificado', 'Restauração de teste concluída: ' . count($m['contagens']) . ' tabelas, ' . array_sum($m['contagens']) . ' registros e ' . count($m['arquivos']) . ' arquivo(s) conferidos.'];
  } finally {
    $srv->exec("DROP DATABASE IF EXISTS `$temp`");
  }
}

function copiarBackupExterno(string $caminho): ?string {
  $dest = config()['backup_externo'] ?? '';
  if ($dest === '') return null;
  if (!is_dir($dest) && !@mkdir($dest, 0750, true)) { error_log('[backup] pasta externa indisponível: ' . $dest); return 'FALHOU: pasta externa indisponível'; }
  $alvo = rtrim($dest, '/\\') . DIRECTORY_SEPARATOR . basename($caminho);
  if (!@copy($caminho, $alvo) || hash_file('sha256', $alvo) !== hash_file('sha256', $caminho)) return 'FALHOU: não foi possível copiar para ' . $dest;
  return $alvo;
}

/** Mantém os N backups válidos mais recentes. Só roda depois que um novo backup foi validado. */
function aplicarRetencao(PDO $ctl): void {
  $n = max(1, (int)($ctl->query("SELECT valor FROM sistema WHERE chave = 'backup_retencao'")->fetchColumn() ?: 8));
  $validos = $ctl->query("SELECT id, arquivo FROM backups WHERE status IN ('verificado','integro') AND removido_em IS NULL ORDER BY iniciado_em DESC")->fetchAll();
  if (count($validos) <= $n) return;
  $dir = pastaBackups();
  foreach (array_slice($validos, $n) as $b) {
    @unlink($dir . DIRECTORY_SEPARATOR . $b['arquivo']);
    $ctl->prepare('UPDATE backups SET removido_em = UTC_TIMESTAMP() WHERE id = ?')->execute([$b['id']]);
  }
  // falhas antigas não ocupam espaço (o arquivo parcial já foi apagado): ficam só no histórico
}

// ===================================================================== restauração
/**
 * Restaura um backup verificado:
 *  1) confere a integridade; 2) faz backup do estado atual; 3) restaura num banco temporário e confere as contagens;
 *  4) troca as tabelas de uma vez (RENAME TABLE atômico); 5) restaura os arquivos enviados.
 * Se o usuário do MySQL não puder criar bancos, restaura diretamente (o backup do passo 2 garante a volta).
 * $comArquivos = false restaura só o banco (usado pela reversão automática de atualizações).
 */
function restaurarBackup(string $arquivo, ?string $usuarioId, bool $comArquivos = true): array {
  @set_time_limit(0);
  $chave = chaveBackup();
  $caminho = pastaBackups() . DIRECTORY_SEPARATOR . $arquivo;
  if (!preg_match('/^[A-Za-z0-9._-]+\.vdcbak$/', $arquivo) || !is_file($caminho)) throw new RuntimeException('Arquivo de backup não encontrado.');
  $manifesto = conferirIntegridade($caminho, $chave); // 1
  $seguranca = executarBackup('pre_restauracao', $usuarioId); // 2
  if (!in_array($seguranca['status'], ['verificado', 'integro'], true)) throw new RuntimeException('O backup do estado atual não foi validado; restauração cancelada.');
  $banco = nomeBanco();
  $srv = conexaoBackup();
  $temp = substr($banco, 0, 40) . '_vdcrest_' . bin2hex(random_bytes(3));
  $velho = substr($banco, 0, 40) . '_vdcold_' . bin2hex(random_bytes(3));
  $visoes = [];
  $modo = 'troca_atomica';
  try {
    $srv->exec("CREATE DATABASE `$temp` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  } catch (PDOException $e) {
    $modo = 'direto';
  }
  $novaPasta = pastaUploads() . '/.restaurando_' . bin2hex(random_bytes(3)); // dentro da própria pasta: funciona também com volume montado (Docker)
  $aoArquivo = function (string $nome, string $dados) use ($novaPasta, $comArquivos) {
    if (!$comArquivos) return;
    $alvo = $novaPasta . '/' . $nome;
    if (!is_dir(dirname($alvo))) mkdir(dirname($alvo), 0750, true);
    file_put_contents($alvo, $dados, FILE_APPEND);
  };
  if ($modo === 'troca_atomica') {
    try {
      $db = conexaoBackup($temp);
      conferirIntegridade($caminho, $chave, function (string $sql) use ($db, &$visoes) {
        if (preg_match('/^(CREATE\b.*\bVIEW|DROP VIEW)/is', $sql)) { $visoes[] = $sql; return; }
        $db->exec($sql);
      }, $aoArquivo); // 3
      foreach ($manifesto['contagens'] as $t => $n) {
        if ((int)$db->query("SELECT count(*) FROM `$t`")->fetchColumn() !== (int)$n) throw new RuntimeException("Contagem divergente na tabela $t.");
      }
      // 4) troca atômica
      $srv->exec("CREATE DATABASE `$velho` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
      $atuais = $srv->query("SELECT table_name FROM information_schema.tables WHERE table_schema = " . $srv->quote($banco) . " AND table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN);
      $novas = $srv->query("SELECT table_name FROM information_schema.tables WHERE table_schema = " . $srv->quote($temp) . " AND table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN);
      $ren = [];
      foreach ($atuais as $t) if (!tabelaForaDoBackup($t)) $ren[] = "`$banco`.`$t` TO `$velho`.`$t`";
      foreach ($novas as $t) $ren[] = "`$temp`.`$t` TO `$banco`.`$t`";
      $vivo = conexaoBackup($banco);
      $vivo->exec('SET FOREIGN_KEY_CHECKS = 0');
      foreach ($vivo->query("SELECT table_name FROM information_schema.views WHERE table_schema = DATABASE()")->fetchAll(PDO::FETCH_COLUMN) as $v) $vivo->exec("DROP VIEW IF EXISTS `$v`");
      $vivo->exec('RENAME TABLE ' . implode(', ', $ren));
      foreach ($visoes as $v) $vivo->exec($v);
      $vivo->exec('SET FOREIGN_KEY_CHECKS = 1');
    } finally {
      $srv->exec("DROP DATABASE IF EXISTS `$temp`");
      $srv->exec("DROP DATABASE IF EXISTS `$velho`");
    }
  } else {
    $vivo = conexaoBackup($banco);
    conferirIntegridade($caminho, $chave, fn(string $sql) => $vivo->exec($sql), $aoArquivo);
  }
  // 5) arquivos enviados: a pasta atual é preservada com outro nome
  $atual = pastaUploads();
  if ($comArquivos && (is_dir($novaPasta) || $manifesto['arquivos'] === [])) trocarPastaUploads($atual, $novaPasta);
  return ['modo' => $modo, 'backup_seguranca' => $seguranca['arquivo'], 'data_backup' => $manifesto['criado_em'], 'contagens' => $manifesto['contagens']];
}

/**
 * Coloca o conteúdo restaurado no lugar do atual. O conteúdo atual é guardado em .antes_restauracao_<data>
 * dentro da própria pasta (a pasta não é renomeada: pode ser um volume montado, como no Docker).
 */
function trocarPastaUploads(string $atual, string $nova): void {
  if (!is_dir($atual)) mkdir($atual, 0750, true);
  $guardar = $atual . '/.antes_restauracao_' . gmdate('Ymd-His');
  @mkdir($guardar, 0750);
  foreach (scandir($atual) as $n) {
    if ($n === '.' || $n === '..' || str_starts_with($n, '.antes_restauracao_') || str_starts_with($n, '.restaurando_')) continue;
    rename("$atual/$n", "$guardar/$n");
  }
  if (is_dir($nova)) {
    foreach (scandir($nova) as $n) if ($n !== '.' && $n !== '..') rename("$nova/$n", "$atual/$n");
    @rmdir($nova);
  }
}

// ===================================================================== agendamento
/** Backup semanal: devido se passou do dia/hora configurados nesta semana e ainda não há backup válido desde então. */
function backupSemanalPendente(?DateTimeImmutable $agora = null): bool {
  $cfg = configBackup();
  if (!$cfg['ativo']) return false;
  $tz = new DateTimeZone('America/Sao_Paulo');
  $agora ??= new DateTimeImmutable('now', $tz);
  [$h, $mi] = array_map('intval', explode(':', $cfg['hora']) + [0, 0]);
  $dias = ((int)$agora->format('w') - $cfg['dia_semana'] + 7) % 7;
  $marco = $agora->setTime($h, $mi)->modify("-$dias days");
  if ($marco > $agora) $marco = $marco->modify('-7 days');
  $desde = $marco->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
  return !Db::valor("SELECT 1 FROM backups WHERE tipo = 'automatico' AND status IN ('verificado','integro','em_andamento') AND iniciado_em >= :d", ['d' => $desde]);
}

function executarBackupSemanalSePendente(): ?array {
  if (!backupSemanalPendente()) return null;
  // trava para que execuções simultâneas (navegador + agendador do Windows) não dupliquem
  if (!(int)Db::valor("SELECT GET_LOCK('vdc_backup', 0)")) return null;
  try {
    if (!backupSemanalPendente()) return null;
    return executarBackup('automatico');
  } finally {
    Db::valor("SELECT RELEASE_LOCK('vdc_backup')");
  }
}
