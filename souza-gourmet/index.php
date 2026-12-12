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
// ---- SEO técnico por rota: canonical, Open Graph e dados estruturados nas páginas públicas; noindex nas áreas privadas.
// Só valores fixos e o host validado entram no HTML (nada vindo da URL é inserido sem filtro).
$rota = '/' . trim((string)preg_replace('#^' . preg_quote(rtrim($pasta, '/'), '#') . '#', '', (string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH)), '/');
$publicas = [
  '/' => ['Souza Gourmet — gestão para confeitarias artesanais', 'Souza Gourmet: pedidos, estoque, fichas técnicas, financeiro e loja online para confeitarias artesanais delivery.'],
  '/login' => ['Entrar — Souza Gourmet', 'Acesse o painel da sua confeitaria no Souza Gourmet.'],
  '/cliente' => ['Área do cliente — Souza Gourmet', 'Acompanhe seus pedidos e faça encomendas na confeitaria.'],
  '/cadastro' => ['Criar conta — Souza Gourmet', 'Crie sua conta de cliente para fazer encomendas na confeitaria.'],
  '/privacidade' => ['Privacidade — Souza Gourmet', 'Como o Souza Gourmet trata e protege os seus dados pessoais.'],
];
$host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
$producaoPublica = $host !== '' && preg_match('/^[a-z0-9.-]+$/', $host) && !in_array($host, ['localhost', '127.0.0.1'], true) && !str_ends_with($host, '.local');
$extra = '';
if (isset($publicas[$rota]) && $producaoPublica) {
  [$titulo, $desc] = $publicas[$rota];
  $base = 'https://' . $host; // domínio público sempre é servido por HTTPS
  $url = $base . ($rota === '/' ? '/' : $rota);
  $e = fn(string $v) => htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
  $extra .= '<link rel="canonical" href="' . $e($url) . '">'
    . '<meta property="og:type" content="website"><meta property="og:site_name" content="Souza Gourmet"><meta property="og:locale" content="pt_BR">'
    . '<meta property="og:title" content="' . $e($titulo) . '"><meta property="og:description" content="' . $e($desc) . '"><meta property="og:url" content="' . $e($url) . '">'
    . '<meta name="twitter:card" content="summary"><meta name="twitter:title" content="' . $e($titulo) . '"><meta name="twitter:description" content="' . $e($desc) . '">';
  if ($rota === '/') {
    $ld = ['@context' => 'https://schema.org', '@graph' => [
      ['@type' => 'Organization', 'name' => 'Souza Gourmet', 'url' => $base . '/', 'logo' => $base . '/icone.svg'],
      ['@type' => 'WebSite', 'name' => 'Souza Gourmet', 'url' => $base . '/', 'inLanguage' => 'pt-BR'],
    ]];
    $extra .= '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . '</script>';
  }
  $html = preg_replace('#<meta name="description"[^>]*>#i', '<meta name="description" content="' . $e($desc) . '">', $html, 1);
  $html = preg_replace('#<title>.*?</title>#is', '<title>' . $e($titulo) . '</title>', $html, 1);
} else {
  // Painel, loja de um cliente específico, redefinição de senha etc.: não devem aparecer em buscadores
  $extra .= '<meta name="robots" content="noindex, nofollow">';
}
$html = preg_replace('#</head>#i', $extra . '</head>', $html, 1);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
echo $html;
