<?php
/** Criação do banco, das tabelas e do conteúdo da Escola. Usado por instalar.php (navegador ou terminal). */
declare(strict_types=1);

const VERSAO_ESQUEMA = '1';

/** Requisitos do servidor. Retorna a lista de problemas (vazia = tudo certo). */
function verificarRequisitos(): array {
  $p = [];
  if (PHP_VERSION_ID < 80100) $p[] = 'PHP 8.1 ou superior é necessário (atual: ' . PHP_VERSION . '). Atualize o XAMPP.';
  $ext = ['pdo_mysql' => 'acesso ao MySQL', 'bcmath' => 'cálculos financeiros exatos', 'mbstring' => 'textos com acentos', 'fileinfo' => 'conferência de arquivos enviados', 'json' => 'troca de dados'];
  foreach ($ext as $e => $uso) {
    if (!extension_loaded($e)) $p[] = "Extensão PHP \"$e\" desativada ($uso). No XAMPP: Config do Apache → PHP (php.ini), remova o ; de extension=$e e reinicie o Apache.";
  }
  if (!is_writable(__DIR__)) $p[] = 'A pasta app/ precisa permitir gravação (para salvar a configuração e os arquivos enviados).';
  return $p;
}

/** Conecta ao servidor MySQL (sem escolher banco) para poder criá-lo. */
function conectarServidor(array $db): PDO {
  $dsn = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $db['host'], (int)($db['porta'] ?? 3306));
  return new PDO($dsn, $db['usuario'], $db['senha'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
}

/** Cria o banco (se preciso), as tabelas (uma única vez) e atualiza as aulas da Escola. Retorna mensagens. */
function instalarBanco(array $db): array {
  if (!preg_match('/^[A-Za-z0-9_]{1,64}$/', $db['nome'])) throw new InvalidArgumentException('Nome do banco inválido (use letras, números e _).');
  $msgs = [];
  $pdo = conectarServidor($db);
  $pdo->exec('CREATE DATABASE IF NOT EXISTS `' . $db['nome'] . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
  $pdo->exec('USE `' . $db['nome'] . '`');
  $pdo->exec("SET time_zone = '+00:00'");
  $existe = (bool)$pdo->query("SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'sistema'")->fetchColumn();
  $versao = $existe ? $pdo->query("SELECT valor FROM sistema WHERE chave = 'versao_esquema'")->fetchColumn() : false;
  if ($versao === false) {
    if ($existe) throw new RuntimeException('O banco já contém tabelas de uma instalação incompleta. Use um banco vazio ou apague as tabelas.');
    $sql = file_get_contents(__DIR__ . '/schema.sql');
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);
    foreach (preg_split('/;\s*\n/', $sql) as $cmd) {
      if (trim($cmd) !== '') $pdo->exec($cmd);
    }
    $pdo->prepare("INSERT INTO sistema (chave, valor) VALUES ('versao_esquema', ?)")->execute([VERSAO_ESQUEMA]);
    $msgs[] = 'Tabelas criadas.';
    require_once __DIR__ . '/migracoes.php';
    $msgs = array_merge($msgs, aplicarMigracoes($pdo)); // banco novo: sem dados, não precisa de backup prévio
  } else {
    $msgs[] = 'Tabelas já existentes (versão ' . $versao . ') — mantidas.';
    require_once __DIR__ . '/migracoes.php';
    if ((int)$versao < versaoMaisRecente()) $msgs[] = 'Há atualizações do banco pendentes: serão aplicadas automaticamente, com backup prévio, no próximo acesso ao sistema.';
  }
  $aulas = json_decode(file_get_contents(__DIR__ . '/dados/escola.json'), true, 512, JSON_THROW_ON_ERROR);
  $st = $pdo->prepare(
    'INSERT INTO aulas (id, modulo, modulo_titulo, ordem, titulo, objetivo, explicacao, conteudo, exemplos, atividade, checklist, link_modulo)
     VALUES (:id, :modulo, :modulo_titulo, :ordem, :titulo, :objetivo, :explicacao, :conteudo, :exemplos, :atividade, :checklist, :link_modulo)
     ON DUPLICATE KEY UPDATE modulo = VALUES(modulo), modulo_titulo = VALUES(modulo_titulo), ordem = VALUES(ordem), titulo = VALUES(titulo),
       objetivo = VALUES(objetivo), explicacao = VALUES(explicacao), conteudo = VALUES(conteudo), exemplos = VALUES(exemplos),
       atividade = VALUES(atividade), checklist = VALUES(checklist), link_modulo = VALUES(link_modulo)');
  foreach ($aulas as $a) {
    $a['checklist'] = json_encode($a['checklist'], JSON_UNESCAPED_UNICODE);
    $st->execute($a);
  }
  $msgs[] = count($aulas) . ' aulas da Escola carregadas.';
  return $msgs;
}

function gravarConfig(string $arquivo, array $db, string $ambiente): void {
  $conteudo = "<?php\n// Gerado pelo instalador. Não versionar: contém a senha do banco.\nreturn " . var_export([
    'db' => ['host' => $db['host'], 'porta' => (int)$db['porta'], 'nome' => $db['nome'], 'usuario' => $db['usuario'], 'senha' => $db['senha']],
    'ambiente' => $ambiente,
    'app_url' => '',
  ], true) . ";\n";
  if (file_put_contents($arquivo, $conteudo, LOCK_EX) === false) throw new RuntimeException('Não foi possível gravar ' . $arquivo . '. Verifique as permissões da pasta.');
  @chmod($arquivo, 0640);
}
