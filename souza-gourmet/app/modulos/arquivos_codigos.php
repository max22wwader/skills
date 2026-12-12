<?php
/**
 * CENTRAL DE ARQUIVOS E CÓDIGOS (somente administrador).
 * Armazena arquivos de interface e códigos com histórico de versões. O armazenamento fica FORA da área pública (app/dados/central/,
 * nomes aleatórios, sem extensão executável) e NADA enviado é executado. Para colocar um item no ar, "Preparar publicação" gera um
 * pacote na Central de Atualizações, que faz toda a validação, pede aprovação e senha, faz backup e permite reverter.
 */
declare(strict_types=1);

const CA_CATEGORIAS = ['imagem', 'icone', 'logotipo', 'interface', 'configuracao', 'documento', 'codigo'];
const CA_EXT_ARQUIVO = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'svg', 'pdf', 'json', 'txt', 'css', 'woff', 'woff2', 'ttf', 'otf', 'md', 'csv', 'xml'];
const CA_EXT_CODIGO = ['php', 'html', 'js', 'css', 'json', 'sql', 'md', 'txt', 'xml', 'yml', 'yaml'];
const CA_MAX_ARQUIVO = 10 * 1024 * 1024;
const CA_MAX_CODIGO = 2 * 1024 * 1024;
const CA_MIME_IMG = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'gif' => 'image/gif', 'ico' => ['image/x-icon', 'image/vnd.microsoft.icon']];

function caAdmin(): void { exigirPapel('admin'); }
function caPasta(): string {
  $d = RAIZ_APP . '/dados/central/' . Ctx::$cid;
  if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) erro(500, 'Não foi possível criar a pasta de armazenamento.');
  foreach ([RAIZ_APP . '/dados/central/.htaccess' => "Require all denied\n", RAIZ_APP . '/dados/central/index.html' => ''] as $f => $c) if (!is_file($f)) @file_put_contents($f, $c);
  return $d;
}
function caSenha(): void {
  $hash = (string)Db::valor('SELECT senha_hash FROM usuarios WHERE id = :u', ['u' => Ctx::$uid]);
  if (!password_verify((string)(Req::$corpo['senha'] ?? ''), $hash)) { auditar('central_arquivos_negada', 'central_itens', null, 'senha incorreta'); erro(403, 'Senha incorreta.'); }
}
function caNomeSeguro(string $n): string {
  $n = basename(str_replace('\\', '/', $n));
  $n = preg_replace('/[^\p{L}\p{N} ._\-]/u', '', $n) ?? '';
  $n = trim(preg_replace('/\.{2,}/', '.', $n) ?? '', ' .');
  return mb_substr($n, 0, 120);
}
/** Valida o arquivo enviado (sem executar). Devolve [mime, analise|null]. */
function caValidar(array $f, string $tipo, string $nome): array {
  if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) erro(400, 'Escolha um arquivo para enviar.');
  $max = $tipo === 'codigo' ? CA_MAX_CODIGO : CA_MAX_ARQUIVO;
  if (in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $f['size'] > $max) erro(413, 'Arquivo grande demais (máximo ' . ($max / 1048576) . ' MB).');
  if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) erro(400, 'Falha no envio do arquivo.');
  if ($f['size'] === 0) erro(400, 'O arquivo está vazio.');
  $ext = strtolower(pathinfo($nome, PATHINFO_EXTENSION));
  if (!in_array($ext, $tipo === 'codigo' ? CA_EXT_CODIGO : CA_EXT_ARQUIVO, true)) erro(400, 'Formato não permitido para ' . ($tipo === 'codigo' ? 'código' : 'arquivo') . ': .' . $ext);
  $bruto = (string)file_get_contents($f['tmp_name']);
  $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: 'application/octet-stream';
  if (isset(CA_MIME_IMG[$ext])) {
    $ok = (array)CA_MIME_IMG[$ext];
    if (!in_array($mime, $ok, true)) erro(400, "O conteúdo não corresponde a uma imagem .$ext.");
  } elseif ($ext === 'svg') {
    if (preg_match('/<\s*(script|foreignObject|iframe|object|embed)\b|\son\w+\s*=|javascript:|data:text\/html/i', $bruto)) erro(400, 'SVG com script ou conteúdo ativo foi bloqueado.');
    $mime = 'image/svg+xml';
  } elseif ($ext === 'pdf') {
    if (!str_starts_with($bruto, '%PDF-')) erro(400, 'O conteúdo não é um PDF.');
  } elseif (in_array($ext, ['woff', 'woff2', 'ttf', 'otf'], true)) {
    // fontes: binárias, não executáveis
  } else {
    if (str_contains($bruto, "\0")) erro(400, 'Arquivo de texto inválido (contém bytes binários).');
  }
  if (preg_match('/sk-ant-[A-Za-z0-9_\-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/', $bruto)) erro(400, 'O arquivo contém uma chave ou credencial e foi bloqueado.');
  $analise = null;
  if ($tipo === 'codigo' && $ext === 'php') {
    [$b, $a] = atuAnalisarPhp($bruto);
    if ($b) erro(400, 'Código PHP bloqueado pela análise: ' . implode('; ', array_slice($b, 0, 3)));
    $analise = json_encode(['alertas' => array_slice($a, 0, 20)], JSON_UNESCAPED_UNICODE);
  }
  return [$mime, $analise];
}
function caGuardar(array $f, string $itemId, int $versao, string $mime, ?string $analise, ?string $nota): void {
  $nomeArq = bin2hex(random_bytes(16)) . '.bin';
  $dest = caPasta() . '/' . $nomeArq;
  if (!move_uploaded_file($f['tmp_name'], $dest)) erro(500, 'Não foi possível guardar o arquivo.');
  @chmod($dest, 0640);
  Db::inserir('central_versoes', ['item_id' => $itemId, 'versao' => $versao, 'arquivo' => $nomeArq, 'tamanho' => filesize($dest), 'sha256' => hash_file('sha256', $dest),
    'mime' => $mime, 'nota' => $nota ? mb_substr($nota, 0, 300) : null, 'analise' => $analise, 'enviado_por' => Ctx::$uid]);
}
function caItem(string $id): array { return Db::um('SELECT * FROM central_itens WHERE id = :i AND confeitaria_id = @cid', ['i' => $id]) ?? erro(404, 'Item não encontrado.'); }
function caNota(): ?string { $n = trim((string)($_POST['nota'] ?? '')); return $n === '' ? null : $n; }

Rotas::get('/central-arquivos/pagina', function () { caAdmin(); return new RespostaArquivo(dirname(__DIR__) . '/paginas/central-arquivos.html', 'text/html; charset=utf-8'); });
Rotas::get('/central-arquivos', function () {
  caAdmin();
  $w = 'i.confeitaria_id = @cid'; $p = [];
  if (($c = Req::q('categoria')) && in_array($c, CA_CATEGORIAS, true)) { $w .= ' AND i.categoria = :c'; $p['c'] = $c; }
  if (($t = Req::q('tipo')) && in_array($t, ['arquivo', 'codigo'], true)) { $w .= ' AND i.tipo = :t'; $p['t'] = $t; }
  if (($q = trim((string)Req::q('q'))) !== '') { $w .= ' AND (i.nome LIKE :q OR i.descricao LIKE :q OR i.formato LIKE :q)'; $p['q'] = '%' . addcslashes(mb_substr($q, 0, 60), '%_') . '%'; }
  return Db::todos("SELECT i.id, i.tipo, i.categoria, i.nome, i.formato, i.descricao, i.destino, i.versao_atual, i.preparado_versao, i.preparado_pacote, i.created_at, i.updated_at,
      v.tamanho, v.enviado_por, u.nome AS enviado_por_nome,
      (SELECT count(*) FROM central_versoes x WHERE x.item_id = i.id) AS total_versoes
    FROM central_itens i LEFT JOIN central_versoes v ON v.item_id = i.id AND v.versao = i.versao_atual LEFT JOIN usuarios u ON u.id = v.enviado_por
    WHERE $w ORDER BY i.updated_at DESC LIMIT 500", $p);
});
Rotas::post('/central-arquivos', function () {
  caAdmin();
  postsLimiteTaxa('ca_envio', 2);
  if (!$_FILES && !$_POST && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) erro(413, 'Arquivo grande demais.');
  $f = $_FILES['arquivo'] ?? [];
  $tipo = ($_POST['tipo'] ?? '') === 'codigo' ? 'codigo' : 'arquivo';
  $cat = (string)($_POST['categoria'] ?? ($tipo === 'codigo' ? 'codigo' : 'imagem'));
  if (!in_array($cat, CA_CATEGORIAS, true) || ($tipo === 'codigo') !== ($cat === 'codigo')) erro(400, 'Categoria inválida para este tipo.');
  $nome = caNomeSeguro((string)($_POST['nome'] ?? '')) ?: caNomeSeguro((string)($f['name'] ?? ''));
  if (mb_strlen($nome) < 3 || !str_contains($nome, '.')) erro(400, 'Informe um nome com extensão (ex.: logo.png).');
  [$mime, $analise] = caValidar($f, $tipo, $nome);
  $desc = trim((string)($_POST['descricao'] ?? '')); $destino = trim((string)($_POST['destino'] ?? ''));
  if ($destino !== '' && ($m = atuCaminhoBloqueado($destino))) erro(400, "Destino inválido: $m.");
  $ex = Db::um('SELECT id, versao_atual FROM central_itens WHERE confeitaria_id = @cid AND tipo = :t AND nome = :n', ['t' => $tipo, 'n' => $nome]);
  if ($ex) { // mesmo nome = substituição: vira nova versão (as anteriores continuam guardadas)
    $v = (int)$ex['versao_atual'] + 1;
    caGuardar($f, $ex['id'], $v, $mime, $analise, caNota() ?? 'Substituição');
    Db::exec('UPDATE central_itens SET versao_atual = :v, updated_at = CURRENT_TIMESTAMP, categoria = :c WHERE id = :i', ['v' => $v, 'i' => $ex['id'], 'c' => $cat]);
    auditar('central_arquivo_versao', 'central_itens', $ex['id'], null, ['versao' => $v]);
    return ['id' => $ex['id'], 'versao' => $v, 'substituiu' => true];
  }
  $id = Db::inserir('central_itens', ['tipo' => $tipo, 'categoria' => $cat, 'nome' => $nome, 'formato' => strtolower(pathinfo($nome, PATHINFO_EXTENSION)),
    'descricao' => $desc !== '' ? mb_substr($desc, 0, 300) : null, 'destino' => $destino !== '' ? $destino : null, 'versao_atual' => 1, 'criado_por' => Ctx::$uid]);
  caGuardar($f, $id, 1, $mime, $analise, caNota() ?? 'Primeiro envio');
  criado(); auditar('central_arquivo_enviar', 'central_itens', $id, null, ['nome' => $nome, 'tipo' => $tipo]);
  return ['id' => $id, 'versao' => 1, 'substituiu' => false];
});
Rotas::get('/central-arquivos/{id}', function ($a) {
  caAdmin(); $it = caItem($a['id']);
  $it['versoes'] = Db::todos('SELECT v.versao, v.tamanho, v.sha256, v.nota, v.analise, v.enviado_em, u.nome AS enviado_por_nome FROM central_versoes v LEFT JOIN usuarios u ON u.id = v.enviado_por WHERE v.item_id = :i ORDER BY v.versao DESC', ['i' => $a['id']]);
  return $it;
});
Rotas::put('/central-arquivos/{id}', function ($a) {
  caAdmin(); caItem($a['id']);
  $c = Req::$corpo; $up = [];
  if (array_key_exists('descricao', $c)) $up['descricao'] = ($d = trim((string)$c['descricao'])) !== '' ? mb_substr($d, 0, 300) : null;
  if (array_key_exists('destino', $c)) {
    $d = trim((string)$c['destino']);
    if ($d !== '' && ($m = atuCaminhoBloqueado($d))) erro(400, "Destino inválido: $m.");
    $up['destino'] = $d !== '' ? $d : null;
  }
  if (!$up) return ['ok' => true];
  $up['updated_at'] = agoraUTC();
  Db::atualizar('central_itens', $a['id'], $up);
  auditar('central_arquivo_editar', 'central_itens', $a['id'], null, array_keys($up));
  return ['ok' => true];
});
Rotas::post('/central-arquivos/{id}/versao', function ($a) {
  caAdmin(); postsLimiteTaxa('ca_envio', 2);
  $it = caItem($a['id']);
  $f = $_FILES['arquivo'] ?? [];
  [$mime, $analise] = caValidar($f, $it['tipo'], $it['nome']);
  $v = (int)$it['versao_atual'] + 1;
  caGuardar($f, $it['id'], $v, $mime, $analise, caNota() ?? 'Substituição');
  Db::exec('UPDATE central_itens SET versao_atual = :v, updated_at = CURRENT_TIMESTAMP WHERE id = :i', ['v' => $v, 'i' => $it['id']]);
  auditar('central_arquivo_versao', 'central_itens', $it['id'], null, ['versao' => $v]);
  return ['id' => $it['id'], 'versao' => $v];
});
Rotas::get('/central-arquivos/{id}/baixar', function ($a) {
  caAdmin(); $it = caItem($a['id']);
  $n = (int)(Req::q('versao') ?: $it['versao_atual']);
  $v = Db::um('SELECT arquivo FROM central_versoes WHERE item_id = :i AND versao = :n', ['i' => $a['id'], 'n' => $n]) ?? erro(404, 'Versão não encontrada.');
  $arq = caPasta() . '/' . $v['arquivo'];
  if (!preg_match('/^[0-9a-f]{32}\.bin$/', $v['arquivo']) || !is_file($arq)) erro(404, 'Arquivo não encontrado no armazenamento.');
  auditar('central_arquivo_baixar', 'central_itens', $a['id'], null, ['versao' => $n]);
  header('X-Content-Type-Options: nosniff');
  return new RespostaArquivo($arq, 'application/octet-stream', pathinfo($it['nome'], PATHINFO_FILENAME) . "_v$n." . $it['formato']);
});
Rotas::post('/central-arquivos/{id}/restaurar', function ($a) {
  caAdmin(); $it = caItem($a['id']);
  $n = (int)(Req::$corpo['versao'] ?? 0);
  $o = Db::um('SELECT * FROM central_versoes WHERE item_id = :i AND versao = :n', ['i' => $a['id'], 'n' => $n]) ?? erro(404, 'Versão não encontrada.');
  $orig = caPasta() . '/' . $o['arquivo'];
  if (!is_file($orig)) erro(404, 'Arquivo da versão não encontrado.');
  $nomeArq = bin2hex(random_bytes(16)) . '.bin';
  if (!@copy($orig, caPasta() . '/' . $nomeArq)) erro(500, 'Não foi possível copiar a versão.');
  @chmod(caPasta() . '/' . $nomeArq, 0640);
  $v = (int)$it['versao_atual'] + 1;
  Db::inserir('central_versoes', ['item_id' => $a['id'], 'versao' => $v, 'arquivo' => $nomeArq, 'tamanho' => $o['tamanho'], 'sha256' => $o['sha256'], 'mime' => $o['mime'],
    'nota' => "Restaurada da versão $n", 'analise' => $o['analise'], 'enviado_por' => Ctx::$uid]);
  Db::exec('UPDATE central_itens SET versao_atual = :v, updated_at = CURRENT_TIMESTAMP WHERE id = :i', ['v' => $v, 'i' => $a['id']]);
  auditar('central_arquivo_restaurar', 'central_itens', $a['id'], null, ['de' => $n, 'para' => $v]);
  return ['ok' => true, 'versao' => $v];
});
/** Cria um pacote na Central de Atualizações com a versão escolhida; lá ele é analisado, aprovado, aplicado com backup e pode ser revertido. */
Rotas::post('/central-arquivos/{id}/preparar', function ($a) {
  caAdmin(); caSenha(); $it = caItem($a['id']);
  if (!class_exists('ZipArchive')) erro(500, 'A extensão ZIP não está disponível neste servidor.');
  $destino = trim((string)($it['destino'] ?? ''));
  if ($destino === '') erro(400, 'Defina o "Destino no site" (ex.: assets/logo.png ou app/modulos/novo.php) antes de preparar a publicação.');
  if ($m = atuCaminhoBloqueado($destino)) erro(400, "Destino não permitido: $m.");
  $n = (int)(Req::$corpo['versao'] ?? $it['versao_atual']);
  $v = Db::um('SELECT arquivo FROM central_versoes WHERE item_id = :i AND versao = :n', ['i' => $a['id'], 'n' => $n]) ?? erro(404, 'Versão não encontrada.');
  $orig = caPasta() . '/' . $v['arquivo'];
  if (!is_file($orig)) erro(404, 'Arquivo da versão não encontrado.');
  $pid = uuid(); $nomeArq = $pid . '.zip'; $dest = atuPasta('pacotes') . '/' . $nomeArq;
  $z = new ZipArchive();
  if ($z->open($dest, ZipArchive::CREATE) !== true) erro(500, 'Não foi possível montar o pacote.');
  $z->addFromString('atualizacao.json', json_encode(['nome' => mb_substr(preg_replace('/[^\w .\-]/u', '', 'Central de Arquivos - ' . $it['nome']), 0, 110), 'versao' => 'v' . $n,
    'descricao' => 'Publicação da versão ' . $n . ' de ' . $it['nome'] . ' em ' . $destino], JSON_UNESCAPED_UNICODE));
  $z->addFile($orig, 'arquivos/' . $destino);
  $z->close(); @chmod($dest, 0640);
  $an = atuAnalisar($dest);
  $mf = $an['manifesto'] ?? ['nome' => 'Central de Arquivos', 'versao' => 'v' . $n, 'descricao' => ''];
  $status = $an['bloqueios'] ? 'reprovado' : 'analisado';
  Db::inserir('atualizacoes_pacotes', ['id' => $pid, 'nome' => $mf['nome'], 'versao' => $mf['versao'], 'descricao' => $mf['descricao'] ?: null, 'arquivo' => $nomeArq, 'tamanho' => filesize($dest),
    'sha256' => hash_file('sha256', $dest), 'status' => $status, 'risco' => $an['risco'], 'analise' => json_encode($an, JSON_UNESCAPED_UNICODE), 'enviado_por' => Ctx::$uid]);
  atuRegistrar('analise', $pid, !$an['bloqueios'], ['origem' => 'central_arquivos', 'risco' => $an['risco'], 'bloqueios' => count($an['bloqueios'])]);
  Db::exec('UPDATE central_itens SET preparado_versao = :n, preparado_pacote = :p WHERE id = :i', ['n' => $n, 'p' => $pid, 'i' => $a['id']]);
  auditar('central_arquivo_preparar', 'central_itens', $a['id'], null, ['versao' => $n, 'pacote' => $pid, 'status' => $status]);
  return ['ok' => true, 'pacote' => $pid, 'status' => $status, 'bloqueios' => $an['bloqueios']];
});
Rotas::del('/central-arquivos/{id}', function ($a) {
  caAdmin(); caSenha(); $it = caItem($a['id']);
  foreach (Db::todos('SELECT arquivo FROM central_versoes WHERE item_id = :i', ['i' => $a['id']]) as $v) if (preg_match('/^[0-9a-f]{32}\.bin$/', $v['arquivo'])) @unlink(caPasta() . '/' . $v['arquivo']);
  Db::exec('DELETE FROM central_versoes WHERE item_id = :i', ['i' => $a['id']]);
  Db::exec('DELETE FROM central_itens WHERE id = :i AND confeitaria_id = @cid', ['i' => $a['id']]);
  auditar('central_arquivo_excluir', 'central_itens', $a['id'], null, ['nome' => $it['nome']]);
  return ['ok' => true];
});
