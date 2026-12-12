<?php
/**
 * Diagnóstico do ambiente do Cron (somente linha de comando; não mostra senhas nem chaves).
 *   php app/ia/diagnostico-cron.php
 * Confere: PHP em uso, extensões, funções bloqueadas, limites, conexão com o banco, trava GET_LOCK, migração e chave de IA (só "sim/não").
 */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }

$ok = true;
$linha = function (string $k, string $v, ?bool $bom = null) use (&$ok) { if ($bom === false) $ok = false; echo str_pad($k, 26) . ($bom === null ? '' : ($bom ? '[OK]   ' : '[FALHA] ')) . $v . "\n"; };
echo "== Diagnóstico do trabalhador da equipe de IA (Cron) ==\n";
$linha('PHP (binário)', PHP_BINARY ?: '(desconhecido)');
$linha('PHP (versão)', PHP_VERSION, PHP_VERSION_ID >= 80100);
$linha('Pasta do projeto', dirname(__DIR__, 2));
$linha('Usuário do sistema', function_exists('posix_getpwuid') ? (posix_getpwuid(posix_geteuid())['name'] ?? '?') : (get_current_user() ?: '?'));
$linha('php.ini carregado', (string)(php_ini_loaded_file() ?: '(nenhum)'));
foreach (['pdo_mysql', 'curl', 'mbstring', 'bcmath', 'fileinfo', 'json', 'openssl'] as $e) $linha("extensão $e", extension_loaded($e) ? 'ativa' : 'AUSENTE', extension_loaded($e));
$bloq = array_filter(array_map('trim', explode(',', (string)ini_get('disable_functions'))));
$linha('funções bloqueadas', $bloq ? implode(', ', $bloq) : 'nenhuma', null);
$linha('max_execution_time', ini_get('max_execution_time') . ' s (0 = sem limite no CLI)', null);
$linha('memory_limit', (string)ini_get('memory_limit'), null);
try {
  require dirname(__DIR__) . '/carregar.php';
  $pdo = Db::pdo();
  $linha('Banco de dados', 'conectado (MySQL/MariaDB ' . $pdo->query('SELECT VERSION()')->fetchColumn() . ')', true);
  $linha('Esquema do banco', 'versão ' . versaoAtualBanco($pdo) . ' de ' . versaoMaisRecente(), versaoAtualBanco($pdo) >= versaoMaisRecente());
  $trava = (int)$pdo->query("SELECT GET_LOCK('vdc_ia_diag', 0)")->fetchColumn();
  $pdo->query("SELECT RELEASE_LOCK('vdc_ia_diag')");
  $linha('Trava GET_LOCK', $trava ? 'funciona (impede execuções duplicadas)' : 'NÃO obteve a trava', (bool)$trava);
  $linha('Chave da Anthropic', IA::configurada() ? 'presente (valor não exibido)' : 'NÃO configurada (veja app/chave-ia.exemplo.php)', null);
  $u = Db::valor("SELECT valor FROM sistema WHERE chave = 'ia_trabalhador'");
  $linha('Último sinal do serviço', $u ? explode('|', (string)$u)[0] . ' UTC' : 'nenhum ainda', null);
} catch (Throwable $e) {
  $linha('Banco de dados', 'ERRO: ' . preg_replace('/(password|senha)[^,;)]*/i', '$1=***', $e->getMessage()), false);
}
echo $ok ? "RESULTADO: ambiente pronto para o Cron.\n" : "RESULTADO: há problemas acima.\n";
exit($ok ? 0 : 1);
