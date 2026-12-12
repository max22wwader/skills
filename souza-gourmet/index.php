<?php
/**
 * Entrega a interface (aplicativo React) para qualquer tela do sistema.
 * Informa ao navegador a pasta onde o sistema está instalado (tag <base>), para funcionar
 * em qualquer subpasta do XAMPP (ex.: http://localhost/viver-de-confeitaria/).
 */
declare(strict_types=1);

$modelo = __DIR__ . '/app/interface.html';
header_remove('X-Powered-By');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');
// Política de conteúdo: só scripts do próprio sistema (bloqueia scripts injetados), sem ser embutido em outros sites
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
  . "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self'; worker-src 'self' blob:; "
  . "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'");
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
if (!is_file(__DIR__ . '/app/config.php') && !getenv('VDC_CONFIG')) {
  header('Location: instalar.php');
  exit;
}
if (!is_file($modelo)) {
  http_response_code(500);
  header('Content-Type: text/plain; charset=utf-8');
  exit('Interface não encontrada. Gere com: npm run build:php');
}
$pasta = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/') . '/';
$html = file_get_contents($modelo);
$html = preg_replace('/<head>/i', '<head><base href="' . htmlspecialchars($pasta, ENT_QUOTES, 'UTF-8') . '">', $html, 1);
// ---- Indexação: o site NÃO deve aparecer em buscadores (noindex em todas as páginas; sem canonical/Open Graph/dados estruturados).
header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
$extra = '<meta name="robots" content="noindex, nofollow, noarchive, nosnippet"><meta name="googlebot" content="noindex, nofollow">';
$html = preg_replace('#</head>#i', $extra . '</head>', $html, 1);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
echo $html;
