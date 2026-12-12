<?php
/**
 * Renderizador de artes (PHP GD + FreeType). Sem serviços externos e sem custo.
 * Entrada: dados já validados (textos, caminhos de foto/logo locais, preços JÁ confirmados no catálogo).
 * Saída: JPEG (string binária). Nenhum texto vem do servidor de terceiros; fontes embutidas em app/posts/fontes.
 * Arquitetura preparada para IA de imagem: ver ArteFundo (interface) — hoje só existe o fundo local por modelo.
 */
declare(strict_types=1);

interface ArteFundo { /** devolve uma imagem GD de fundo (w×h) ou null para usar o fundo do modelo */ public function fundo(int $w, int $h, array $contexto): ?GdImage; }

final class ArtePost {
  public const FORMATOS = ['feed' => [1080, 1350], 'quadrado' => [1080, 1080], 'story' => [1080, 1920], 'carrossel' => [1080, 1350]];
  public const MODELOS = ['classico' => 'Clássico (creme e rosa)', 'chocolate' => 'Chocolate (escuro e dourado)', 'rosa' => 'Rosa (cor da marca)', 'minimal' => 'Minimalista (branco)'];
  private const PX = 4 / 3; // GD mede fontes em pontos (96 dpi): 1 pt = 1,333 px
  public static ?ArteFundo $fundoExterno = null; // ponto de extensão futuro (IA de imagem); nulo na versão atual

  public static function disponivel(): bool {
    return extension_loaded('gd') && function_exists('imagettftext') && function_exists('imagecreatetruecolor') && function_exists('imagejpeg')
      && is_file(self::fonte('serif')) && is_file(self::fonte('sans'));
  }
  public static function fonte(string $n): string {
    $m = ['serif' => 'Caladea-Bold.ttf', 'serifi' => 'Caladea-BoldItalic.ttf', 'sans' => 'Inter-Regular.otf', 'semi' => 'Inter-SemiBold.otf', 'bold' => 'Inter-Bold.otf', 'xbold' => 'Inter-ExtraBold.otf'];
    return __DIR__ . '/fontes/' . ($m[$n] ?? $m['sans']);
  }

  // ------------------------------------------------------------------ utilidades de cor e texto
  public static function rgb(string $hex, array $padrao = [201, 133, 145]): array {
    return preg_match('/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i', trim($hex), $m) ? [hexdec($m[1]), hexdec($m[2]), hexdec($m[3])] : $padrao;
  }
  private static function mix(array $a, array $b, float $t): array { return [(int)round($a[0] + ($b[0] - $a[0]) * $t), (int)round($a[1] + ($b[1] - $a[1]) * $t), (int)round($a[2] + ($b[2] - $a[2]) * $t)]; }
  private static function lum(array $c): float { return (0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2]) / 255; }
  private static function cor(GdImage $im, array $c, int $alpha = 0): int { return imagecolorallocatealpha($im, $c[0], $c[1], $c[2], $alpha); }

  /** Remove emojis e símbolos que as fontes não desenham (a legenda os mantém; a arte não). */
  public static function limparTexto(string $t): string {
    $t = preg_replace('/[\x{1F000}-\x{1FFFF}\x{2190}-\x{21FF}\x{2300}-\x{27BF}\x{2B00}-\x{2BFF}\x{FE00}-\x{FE0F}\x{200B}-\x{200F}\x{E000}-\x{F8FF}]/u', '', $t) ?? $t;
    return trim(preg_replace('/[ \t]+/u', ' ', $t) ?? $t);
  }
  private static function medir(string $texto, string $fonte, int $tam): array { $b = imagettfbbox($tam, 0, $fonte, $texto); return [abs($b[2] - $b[0]), abs($b[7] - $b[1])]; }
  /** Quebra o texto em linhas que cabem em $larg. Palavras maiores que a largura são cortadas. */
  private static function quebrar(string $texto, string $fonte, int $tam, int $larg): array {
    $linhas = [];
    foreach (preg_split('/\R/u', $texto) ?: [] as $par) {
      $atual = '';
      foreach (preg_split('/\s+/u', trim($par), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $p) {
        while (self::medir($p, $fonte, $tam)[0] > $larg && mb_strlen($p) > 1) { // palavra gigante
          $corte = mb_strlen($p) - 1;
          while ($corte > 1 && self::medir(mb_substr($p, 0, $corte), $fonte, $tam)[0] > $larg) $corte--;
          if ($atual !== '') { $linhas[] = $atual; $atual = ''; }
          $linhas[] = mb_substr($p, 0, $corte); $p = mb_substr($p, $corte);
        }
        $teste = $atual === '' ? $p : "$atual $p";
        if ($atual !== '' && self::medir($teste, $fonte, $tam)[0] > $larg) { $linhas[] = $atual; $atual = $p; } else $atual = $teste;
      }
      if ($atual !== '') $linhas[] = $atual;
    }
    return $linhas;
  }
  /** Maior tamanho de fonte (entre $max e $min) em que o texto cabe em $larg×$alt e em $maxLinhas. Reduz com reticências no pior caso. */
  private static function ajustar(string $texto, string $fonte, int $larg, int $alt, int $max, int $min, int $maxLinhas, float $entre = 1.2): array {
    for ($t = $max; $t >= $min; $t -= 2) {
      $l = self::quebrar($texto, $fonte, $t, $larg);
      if (count($l) <= $maxLinhas && count($l) * $t * self::PX * $entre <= $alt) return ['tam' => $t, 'linhas' => $l, 'alt' => (int)round(count($l) * $t * self::PX * $entre)];
    }
    $l = self::quebrar($texto, $fonte, $min, $larg);
    $l = array_slice($l, 0, max(1, min($maxLinhas, (int)floor($alt / ($min * self::PX * $entre)))));
    $ult = array_key_last($l);
    $l[$ult] = rtrim($l[$ult], " .,;:") . '…';
    while (self::medir($l[$ult], $fonte, $min)[0] > $larg && mb_strlen($l[$ult]) > 2) $l[$ult] = rtrim(mb_substr($l[$ult], 0, -2)) . '…';
    return ['tam' => $min, 'linhas' => $l, 'alt' => (int)round(count($l) * $min * self::PX * $entre)];
  }
  /** Desenha linhas já quebradas. $y é o topo do bloco. Devolve o y logo abaixo. */
  private static function linhas(GdImage $im, array $bloco, string $fonte, int $x, int $y, int $cor, string $alinha = 'e', int $larg = 0, float $entre = 1.2): int {
    $t = $bloco['tam'];
    foreach ($bloco['linhas'] as $i => $linha) {
      $w = self::medir($linha, $fonte, $t)[0];
      $px = $alinha === 'c' ? $x + (int)(($larg - $w) / 2) : ($alinha === 'd' ? $x + $larg - $w : $x);
      imagettftext($im, $t, 0, $px, (int)($y + $t * 0.98 + $i * $t * self::PX * $entre), $cor, $fonte, $linha);
    }
    return $y + $bloco['alt'];
  }

  // ------------------------------------------------------------------ formas com suavização (desenhadas em 4x e reduzidas)
  private static function forma(GdImage $im, string $tipo, int $x, int $y, int $w, int $h, int $raio, array $c, int $alpha = 0): void {
    $s = 4; $W = max(1, $w * $s); $H = max(1, $h * $s);
    $t = imagecreatetruecolor($W, $H);
    imagealphablending($t, false); imagesavealpha($t, true);
    imagefill($t, 0, 0, imagecolorallocatealpha($t, 0, 0, 0, 127));
    $col = imagecolorallocatealpha($t, $c[0], $c[1], $c[2], $alpha);
    if ($tipo === 'circulo') imagefilledellipse($t, (int)($W / 2), (int)($H / 2), $W - 1, $H - 1, $col);
    else {
      $r = min($raio * $s, (int)(min($W, $H) / 2));
      imagefilledrectangle($t, $r, 0, $W - $r - 1, $H - 1, $col); imagefilledrectangle($t, 0, $r, $W - 1, $H - $r - 1, $col);
      foreach ([[$r, $r], [$W - $r - 1, $r], [$r, $H - $r - 1], [$W - $r - 1, $H - $r - 1]] as [$cx, $cy]) imagefilledellipse($t, $cx, $cy, $r * 2, $r * 2, $col);
    }
    $p = imagecreatetruecolor($w, $h);
    imagealphablending($p, false); imagesavealpha($p, true);
    imagefill($p, 0, 0, imagecolorallocatealpha($p, 0, 0, 0, 127));
    imagecopyresampled($p, $t, 0, 0, 0, 0, $w, $h, $W, $H);
    imagealphablending($im, true);
    imagecopy($im, $p, $x, $y, 0, 0, $w, $h);
  }

  /** Foto cortada para cobrir $w×$h, cantos arredondados suaves, sombra leve. $foto: GdImage ou null. */
  private static function foto(GdImage $im, GdImage $foto, int $x, int $y, int $w, int $h, int $raio): void {
    $sw = imagesx($foto); $sh = imagesy($foto);
    $esc = max($w / $sw, $h / $sh);
    $cw = (int)round($w / $esc); $ch = (int)round($h / $esc);
    $cx = (int)(($sw - $cw) / 2); $cy = (int)max(0, min($sh - $ch, ($sh - $ch) * 0.45));
    $cam = imagecreatetruecolor($w, $h);
    imagealphablending($cam, false); imagesavealpha($cam, true);
    imagecopyresampled($cam, $foto, 0, 0, $cx, $cy, $w, $h, $cw, $ch);
    for ($i = 0; $i < $raio; $i++) for ($j = 0; $j < $raio; $j++) {
      foreach ([[$i, $j, $raio, $raio], [$w - 1 - $i, $j, $w - $raio, $raio], [$i, $h - 1 - $j, $raio, $h - $raio], [$w - 1 - $i, $h - 1 - $j, $w - $raio, $h - $raio]] as [$px, $py, $ox, $oy]) {
        $d = sqrt(($px + 0.5 - $ox) ** 2 + ($py + 0.5 - $oy) ** 2);
        if ($d <= $raio - 1) continue;
        $cob = max(0.0, min(1.0, $raio - $d));
        $rgb = imagecolorat($cam, $px, $py);
        $a = (int)round(127 * (1 - $cob));
        imagesetpixel($cam, $px, $py, imagecolorallocatealpha($cam, ($rgb >> 16) & 255, ($rgb >> 8) & 255, $rgb & 255, max($a, ($rgb >> 24) & 127)));
      }
    }
    foreach ([[12, 116], [7, 120], [3, 123]] as [$gr, $al]) self::forma($im, 'rrect', $x - $gr + 2, $y + $gr + 4, $w + $gr * 2 - 4, $h + $gr, $raio + $gr, [40, 20, 15], $al);
    imagealphablending($im, true);
    imagecopy($im, $cam, $x, $y, 0, 0, $w, $h);
  }

  private static function fundo(int $w, int $h, string $modelo, array $marca): GdImage {
    $im = imagecreatetruecolor($w, $h);
    $p = $marca['rgb'];
    [$a, $b] = match ($modelo) {
      'chocolate' => [[48, 25, 20], [84, 48, 38]],
      'rosa' => [self::mix($p, [255, 255, 255], 0.82), self::mix($p, [255, 255, 255], 0.55)],
      'minimal' => [[255, 255, 255], [247, 244, 241]],
      default => [[255, 249, 242], [246, 226, 216]],
    };
    for ($y = 0; $y < $h; $y++) {
      $c = self::mix($a, $b, $y / max(1, $h - 1));
      imageline($im, 0, $y, $w, $y, imagecolorallocate($im, $c[0], $c[1], $c[2]));
    }
    return $im;
  }

  /** Carrega uma imagem local (jpg/png/webp), reduzindo se for enorme. null se inválida. */
  public static function carregarImagem(?string $caminho, int $maxLado = 1800): ?GdImage {
    if (!$caminho || !is_file($caminho) || filesize($caminho) > 15 * 1024 * 1024) return null;
    $info = @getimagesize($caminho);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true) || $info[0] * $info[1] > 40_000_000) return null;
    $im = @match ($info[2]) { IMAGETYPE_JPEG => imagecreatefromjpeg($caminho), IMAGETYPE_PNG => imagecreatefrompng($caminho), default => imagecreatefromwebp($caminho) };
    if (!$im) return null;
    $maior = max(imagesx($im), imagesy($im));
    if ($maior > $maxLado) { $r = imagescale($im, (int)round(imagesx($im) * $maxLado / $maior)); if ($r) $im = $r; }
    return $im;
  }

  // ------------------------------------------------------------------ renderização de um slide/arte
  /**
   * $d: formato, modelo, marca [nome, slogan, rgb, logo(GdImage|null), contato], tipo (capa|conteudo|final),
   *     titulo, subtitulo, texto, chamada, selo, preco ['atual'=>'R$ 12,50','antigo'=>?string], foto (GdImage|null),
   *     indice (n), total (n do carrossel; 0 = post único)
   */
  public static function renderizar(array $d): string {
    if (!self::disponivel()) throw new RuntimeException('PHP GD/FreeType indisponível neste servidor.');
    [$W, $H] = self::FORMATOS[$d['formato']] ?? self::FORMATOS['feed'];
    $modelo = $d['modelo'] ?? 'classico';
    $marca = $d['marca'];
    $im = self::fundo($W, $H, $modelo, $marca);
    imagealphablending($im, true);
    $p = $marca['rgb'];
    $escuro = $modelo === 'chocolate';
    $txt = $escuro ? [255, 243, 232] : [59, 34, 32];
    $suave = $escuro ? [220, 196, 178] : [110, 84, 78];
    $acento = $escuro ? [217, 178, 111] : ($modelo === 'rosa' ? self::mix($p, [40, 20, 20], 0.35) : $p);
    $sobreAcento = self::lum($acento) > 0.62 ? [48, 25, 20] : [255, 255, 255];
    $story = $d['formato'] === 'story';
    $M = 72; $L = $W - 2 * $M;
    $topo = $story ? 250 : 72; $base = $story ? 290 : 72;
    $cTxt = self::cor($im, $txt); $cSuave = self::cor($im, $suave); $cAcento = self::cor($im, $acento); $cSobre = self::cor($im, $sobreAcento);
    $tipo = $d['tipo'] ?? 'capa';

    // decoração discreta
    self::forma($im, 'circulo', $W - 330, -150, 520, 520, 0, $acento, 112);
    self::forma($im, 'circulo', -170, $H - 330, 430, 430, 0, $acento, 116);

    // marca (logotipo ou nome)
    $yMarca = $topo; $hMarca = 64;
    if (!empty($marca['logo']) && $marca['logo'] instanceof GdImage) {
      $lw = imagesx($marca['logo']); $lh = imagesy($marca['logo']); $nh = 64; $nw = (int)min(360, round($lw * $nh / $lh));
      imagealphablending($im, true);
      imagecopyresampled($im, $marca['logo'], $M, $yMarca, 0, 0, $nw, $nh, $lw, $lh);
    } else {
      $nome = self::limparTexto($marca['nome']);
      imagettftext($im, 44, 0, $M, $yMarca + 48, $cAcento, self::fonte('serifi'), $nome);
    }
    if (($d['total'] ?? 0) > 1) {
      $s = ($d['indice'] ?? 1) . '/' . $d['total'];
      $w = self::medir($s, self::fonte('semi'), 30)[0];
      imagettftext($im, 30, 0, $W - $M - $w, $yMarca + 44, $cSuave, self::fonte('semi'), $s);
    }

    $yFim = $H - $base; // limite inferior útil
    $foto = $d['foto'] ?? null;
    $titulo = self::limparTexto((string)($d['titulo'] ?? ''));
    $sub = self::limparTexto((string)($d['subtitulo'] ?? ''));
    $texto = self::limparTexto((string)($d['texto'] ?? ''));
    $chamada = self::limparTexto((string)($d['chamada'] ?? ''));
    $selo = self::limparTexto((string)($d['selo'] ?? ''));
    $preco = $d['preco'] ?? null;

    // faixa inferior (chamada + contato)
    $hCta = 0; $contato = self::limparTexto((string)($marca['contato'] ?? ''));
    $ctaY = $yFim;
    if ($chamada !== '') {
      $tam = 34; $fcta = self::fonte('bold');
      while ($tam > 24 && self::medir($chamada, $fcta, $tam)[0] > $L - 100) $tam -= 2;
      $wc = min($L, self::medir($chamada, $fcta, $tam)[0] + 90);
      $hCta = 84; $ctaY = $yFim - $hCta;
      self::forma($im, 'rrect', $M, $ctaY, $wc, $hCta, 42, $acento);
      imagettftext($im, $tam, 0, $M + (int)(($wc - self::medir($chamada, $fcta, $tam)[0]) / 2), $ctaY + (int)($hCta / 2 + $tam * 0.36), $cSobre, $fcta, $chamada);
      if ($contato !== '') {
        $wx = self::medir($contato, self::fonte('semi'), 28)[0];
        if ($M + $wc + 30 + $wx <= $W - $M) imagettftext($im, 28, 0, $W - $M - $wx, $ctaY + (int)($hCta / 2 + 10), $cSuave, self::fonte('semi'), $contato);
      }
    } elseif ($contato !== '') {
      $hCta = 40; $ctaY = $yFim - $hCta;
      imagettftext($im, 28, 0, $M, $yFim - 8, $cSuave, self::fonte('semi'), $contato);
    }
    $limite = $ctaY - ($hCta ? 36 : 0); // o conteúdo termina aqui
    $yAtual = $yMarca + $hMarca + 40;

    if ($tipo === 'final') {
      // encerramento: mensagem central grande
      $b = self::ajustar($titulo, self::fonte('serif'), $L, (int)($H * 0.30), 120, 60, 4, 1.12);
      $yy = (int)(($yAtual + $limite) / 2 - $b['alt'] / 2 - 40);
      $yy = self::linhas($im, $b, self::fonte('serif'), $M, $yy, $cTxt, 'c', $L, 1.12) + 28;
      if ($sub !== '') { $bs = self::ajustar($sub, self::fonte('sans'), $L - 80, 260, 40, 28, 4); self::linhas($im, $bs, self::fonte('sans'), $M + 40, $yy, $cSuave, 'c', $L - 80); }
    } elseif ($tipo === 'conteudo') {
      $b = self::ajustar($titulo, self::fonte('serif'), $L, 230, 76, 48, 3, 1.1);
      $yAtual = self::linhas($im, $b, self::fonte('serif'), $M, $yAtual, $cTxt, 'e', $L, 1.1) + 26;
      $altFoto = $foto ? (int)min(520, max(0, $limite - $yAtual - 330)) : 0;
      $altTexto = $limite - $yAtual - ($altFoto > 0 ? $altFoto + 36 : 0);
      if ($texto !== '') { $bt = self::ajustar($texto, self::fonte('sans'), $L, max(120, $altTexto), 44, 28, 12, 1.32); $yAtual = self::linhas($im, $bt, self::fonte('sans'), $M, $yAtual, $cTxt, 'e', $L, 1.32) + 30; }
      if ($foto && $altFoto >= 240) { $yF = max($yAtual, $limite - $altFoto); self::foto($im, $foto, $M, $yF, $L, $altFoto, 40); $d['_ancora'] = [$yF, $altFoto, 0]; }
      else { $foto = null; $preco = null; }
    } else { // capa / post único
      $semFoto = !$foto;
      $fracao = $d['formato'] === 'quadrado' ? 0.43 : ($story ? 0.52 : 0.54);
      $altFoto = $semFoto ? 0 : (int)round(($H - $topo - $base) * $fracao);
      $yFoto = $yAtual;
      if ($foto) self::foto($im, $foto, $M, $yFoto, $L, $altFoto, 46);
      $yTit = $semFoto ? $yAtual + 40 : $yFoto + $altFoto + 40;
      $disp = $limite - $yTit;
      $subAlt = $sub !== '' ? ($d['formato'] === 'quadrado' ? 70 : 120) : 0;
      $b = self::ajustar($titulo, self::fonte('serif'), $L - ($preco && !$foto ? 0 : 0), max(120, $disp - $subAlt - 20), $semFoto ? 124 : 92, $semFoto ? 56 : 46, $semFoto ? 5 : 3, 1.08);
      if ($semFoto) $yTit = max($yTit, (int)(($yAtual + $limite) / 2 - ($b['alt'] + $subAlt + ($preco ? 150 : 0)) / 2));
      $yy = self::linhas($im, $b, self::fonte('serif'), $M, $yTit, $cTxt, 'e', $L, 1.08) + 30;
      if ($sub !== '') { $bs = self::ajustar($sub, self::fonte('sans'), $L - ($foto && $preco ? 250 : 0), max(40, $limite - $yy), 36, 26, $d['formato'] === 'quadrado' ? 2 : 3); self::linhas($im, $bs, self::fonte('sans'), $M, $yy, $cSuave); $yy += $bs['alt']; }
      $d['_ancora'] = [$yFoto, $altFoto, $yy];
    }

    // selo (canto da foto ou topo)
    if ($selo !== '' && $tipo === 'capa') {
      $tam = 30; $ws = self::medir(mb_strtoupper($selo), self::fonte('xbold'), $tam)[0] + 56;
      $xa = $M + ($foto ? 26 : 0); $ya = $foto ? $yAtual + 26 : $yMarca + $hMarca + 8;
      self::forma($im, 'rrect', $xa, $ya, $ws, 64, 32, $acento);
      imagettftext($im, $tam, 0, $xa + 28, $ya + 43, $cSobre, self::fonte('xbold'), mb_strtoupper($selo));
    }

    // preço confirmado (selo redondo sobre a foto, ou pílula grande quando não há foto)
    if (is_array($preco) && !empty($preco['atual']) && $tipo !== 'final') {
      $a = (string)$preco['atual']; $ant = $preco['antigo'] ?? null;
      if (in_array($tipo, ['capa', 'conteudo'], true) && $foto) {
        [$yF, $hF] = $d['_ancora'] ?? [$yAtual, 0, 0];
        $dia = 232; $bx = $W - $M - $dia + 18; $by = $yF + $hF - $dia + 22;
        self::forma($im, 'circulo', $bx - 6, $by - 2, $dia + 12, $dia + 12, 0, [30, 15, 12], 108);
        self::forma($im, 'circulo', $bx, $by, $dia, $dia, 0, $acento);
        $ts = 52; while ($ts > 28 && self::medir($a, self::fonte('xbold'), $ts)[0] > $dia - 40) $ts -= 2;
        $wa = self::medir($a, self::fonte('xbold'), $ts)[0];
        $yy = $by + (int)($dia / 2 + $ts * 0.36) + ($ant ? 16 : 0);
        imagettftext($im, $ts, 0, $bx + (int)(($dia - $wa) / 2), $yy, $cSobre, self::fonte('xbold'), $a);
        if ($ant) {
          $ta = 28; while ($ta > 16 && self::medir($ant, self::fonte('semi'), $ta)[0] > $dia - 44) $ta -= 2;
          $wa2 = self::medir($ant, self::fonte('semi'), $ta)[0]; $xa2 = $bx + (int)(($dia - $wa2) / 2); $ya2 = $by + 70;
          imagettftext($im, $ta, 0, $xa2, $ya2, $cSobre, self::fonte('semi'), $ant);
          imagefilledrectangle($im, $xa2 - 2, $ya2 - 10, $xa2 + $wa2 + 2, $ya2 - 8, $cSobre);
        }
      } else {
        $ts = 64; $wa = self::medir($a, self::fonte('xbold'), $ts)[0] + 80; $hp = 112;
        $yp = max($d['_ancora'][2] ?? $yAtual, $limite - $hp - 10); if (($d['_ancora'][2] ?? 0) && $d['_ancora'][2] + 20 + $hp <= $limite) $yp = $d['_ancora'][2] + 24;
        self::forma($im, 'rrect', $M, $yp, $wa, $hp, 56, $acento);
        imagettftext($im, $ts, 0, $M + 40, $yp + (int)($hp / 2 + $ts * 0.36), $cSobre, self::fonte('xbold'), $a);
        if ($ant) { $wa2 = self::medir($ant, self::fonte('semi'), 32)[0]; $xa2 = $M + $wa + 28; imagettftext($im, 32, 0, $xa2, $yp + (int)($hp / 2 + 11), $cSuave, self::fonte('semi'), $ant); imagefilledrectangle($im, $xa2, $yp + (int)($hp / 2), $xa2 + $wa2, $yp + (int)($hp / 2) + 2, $cSuave); }
      }
    }

    // indicador de carrossel
    if (($d['total'] ?? 0) > 1 && $d['total'] <= 10) {
      $n = (int)$d['total']; $yd = $yFim + 24 - 0; $x0 = (int)(($W - ($n * 22 + ($n - 1) * 12)) / 2);
      if (!$story && $base >= 60) for ($i = 1; $i <= $n; $i++) self::forma($im, 'circulo', $x0 + ($i - 1) * 34, $H - 44, 22, 22, 0, $acento, $i === ($d['indice'] ?? 1) ? 0 : 90);
    }

    ob_start();
    imageinterlace($im, true);
    imagejpeg($im, null, 92);
    return (string)ob_get_clean();
  }
}
