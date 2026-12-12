<?php
/**
 * Ponto de entrada da API (/api/...). O Apache redireciona todas as rotas para cá (ver .htaccess).
 * Cada requisição roda em uma única transação: ou tudo é gravado, ou nada.
 */
declare(strict_types=1);

require dirname(__DIR__) . '/app/carregar.php';

/** Caminho público da API (ex.: /viver-de-confeitaria/api), usado para montar URLs de arquivos. */
function baseApi(): string {
  return rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
}

function responderJson(int $status, mixed $corpo): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($corpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION | JSON_INVALID_UTF8_SUBSTITUTE);
}

ob_start(); // permite encerrar a resposta antes das automações (backup semanal pode demorar)
header_remove('X-Powered-By');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$caminho = (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$base = baseApi();
if ($base !== '' && str_starts_with($caminho, $base)) $caminho = substr($caminho, strlen($base));
$caminho = '/' . trim($caminho, '/');
if ($caminho === '/index.php') $caminho = '/';
$agendar = false;

/** Proteção CSRF: alterações só são aceitas quando a origem do navegador é o próprio sistema. */
function conferirOrigem(string $metodo, string $caminho): void {
  if (!in_array($metodo, ['POST', 'PUT', 'PATCH', 'DELETE'], true) || str_starts_with($caminho, '/pagamentos/webhook')) return;
  $origem = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
  if ($origem === '') return; // clientes que não são navegadores (os navegadores sempre enviam Origin em POST/PUT/DELETE)
  if ($origem === 'null') erro(403, 'Requisição bloqueada: origem não autorizada.'); // iframe isolado, página data: ou arquivo local
  $hostOrigem = parse_url($origem, PHP_URL_HOST) . (($p = parse_url($origem, PHP_URL_PORT)) ? ':' . $p : '');
  $host = $_SERVER['HTTP_HOST'] ?? '';
  $semPorta = fn(string $h) => preg_replace('/:(80|443)$/', '', strtolower($h));
  if ($semPorta($hostOrigem) !== $semPorta($host)) erro(403, 'Requisição bloqueada: origem não autorizada.');
}

$__inicio = microtime(true);
try {
  $rota = Rotas::achar($metodo, $caminho) ?? erro(404, 'Rota não encontrada.');
  conferirOrigem($metodo, $caminho);
  if ($caminho !== '/saude') garantirMigracoes();
  [$fn, $params, $publica] = $rota;
  Req::$query = $_GET;
  $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
  if (in_array($metodo, ['POST', 'PUT', 'PATCH', 'DELETE'], true) && !str_starts_with($tipo, 'multipart/form-data')) {
    $bruto = file_get_contents('php://input') ?: '';
    if (strlen($bruto) > 1024 * 1024) erro(413, 'Requisição muito grande.');
    if (trim($bruto) !== '') {
      // Só JSON: formulários de outros sites (text/plain, urlencoded) não conseguem enviar dados para a API
      if (!str_starts_with(strtolower($tipo), 'application/json')) erro(415, 'Formato não suportado: envie JSON.');
      $json = json_decode($bruto, true);
      if (json_last_error() !== JSON_ERROR_NONE) erro(400, 'JSON inválido.');
      Req::$corpo = is_array($json) ? $json : [];
    }
  }
  Db::iniciar();
  if (!$publica) {
    autenticar();
    $agendar = true;
    // Clientes só acessam a própria área (o restante do sistema é da equipe)
    if (Ctx::$papel === 'cliente' && !preg_match('#^/(cliente|conta|loja)(/|$)#', $caminho)) erro(403, 'Área restrita à equipe da confeitaria.');
    // Permissão configurável: funcionário sem "ver financeiro" não acessa as telas financeiras
    if (Ctx::$papel === 'operador' && preg_match('#^/(financeiro|despesas|entradas|orcamento|dashboard|relatorios)(/|$)#', $caminho) && !permitido('ver_financeiro')) {
      erro(403, 'Seu perfil não tem permissão para ver o financeiro.');
    }
  }
  $resultado = $fn($params);
  Db::confirmar();
  if ($resultado instanceof RespostaArquivo) {
    header('Content-Type: ' . $resultado->mime);
    header('Content-Length: ' . filesize($resultado->caminho));
    header('Cache-Control: private, max-age=3600');
    if ($resultado->nomeDownload !== null) {
      header('Content-Disposition: attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $resultado->nomeDownload) . '"');
      header('Cache-Control: no-store');
    }
    while (ob_get_level()) ob_end_flush();
    readfile($resultado->caminho);
  } else {
    responderJson(Req::$status, $resultado);
  }
} catch (HttpErro $e) {
  Db::desfazer();
  $corpo = ['erro' => $e->getMessage()];
  if ($e->detalhes !== null) $corpo['detalhes'] = $e->detalhes;
  responderJson($e->status, $corpo);
} catch (PDOException $e) {
  Db::desfazer();
  error_log('[api] ' . $e->getMessage());
  $h = traduzirErroBanco($e);
  // Erros de banco inesperados ficam registrados para a IA de Manutenção
  if ($h->status >= 500) iaRegistrarErro('backend', $e->getMessage(), $e->getFile() . ':' . $e->getLine(), "$metodo $caminho", 'erro', Ctx::$cid);
  responderJson($h->status, ['erro' => $h->getMessage()]);
} catch (Throwable $e) {
  Db::desfazer();
  error_log('[api] ' . $e);
  // Registrado para a IA de Manutenção (mensagem, arquivo:linha e as primeiras linhas da pilha; sem dados enviados pelo usuário)
  iaRegistrarErro('backend', get_class($e) . ': ' . $e->getMessage(), $e->getFile() . ':' . $e->getLine() . "\n" . implode("\n", array_slice(explode("\n", $e->getTraceAsString()), 0, 8)), "$metodo $caminho", 'erro', Ctx::$cid);
  responderJson(500, ['erro' => 'Erro interno. Tente novamente; se persistir, contate o suporte.']);
}
// Requisições lentas (> 2 s) viram métrica para o monitoramento
$__ms = (microtime(true) - $__inicio) * 1000;
if ($__ms > 2000) { try { Db::exec('INSERT INTO ia_metricas (tipo, valor, detalhe) VALUES (\'requisicao_lenta\', :v, :d)', ['v' => round($__ms), 'd' => mb_substr("$metodo $caminho", 0, 255)]); } catch (Throwable) {} }

// Automações periódicas (relatórios automáticos e contas atrasadas): no máximo 1x por hora, após a resposta
if ($agendar) {
  // Encerra a resposta ao navegador e continua o trabalho em segundo plano
  ignore_user_abort(true);
  @set_time_limit(0);
  if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
  else {
    if (ob_get_level() && !headers_sent()) { header('Connection: close'); header('Content-Length: ' . ob_get_length()); }
    while (ob_get_level()) ob_end_flush();
    flush();
  }
  try { if (agendamentoPendente()) executarAgendamentos(); }
  catch (Throwable $e) { error_log('[agendador] ' . $e->getMessage()); }
}
