<?php
/**
 * CENTRAL DE MANUTENÇÃO E ATUALIZAÇÕES (somente administrador).
 * Fluxo: enviar pacote (.zip) → análise automática (nada é executado nem aplicado) → aprovação manual → aplicação controlada
 * (backup completo antes, gravação atômica arquivo a arquivo, verificação, reversão automática se falhar) → histórico e reversão.
 *
 * Formato do pacote: atualizacao.json na raiz {"nome","versao","descricao","remover":[caminhos]} + pasta arquivos/ com os arquivos
 * nos mesmos caminhos do site (ex.: arquivos/app/modulos/novo.php). Só app/, assets/, api/ e index.php podem ser alterados.
 * Nunca são tocados: configuração, chaves, banco, uploads, backups, dados e .htaccess. Migrações do banco são sempre aditivas
 * (as do pacote rodam pelo mecanismo normal); a reversão restaura ARQUIVOS — o banco é protegido pelo backup feito antes.
 */
declare(strict_types=1);

const ATU_MAX_ZIP = 30 * 1024 * 1024;
const ATU_MAX_ENTRADAS = 4000;
const ATU_MAX_ARQUIVO = 20 * 1024 * 1024;
const ATU_MAX_TOTAL = 150 * 1024 * 1024;
const ATU_PREFIXOS = ['app/', 'assets/', 'api/'];
const ATU_RAIZ_PERMITIDA = ['index.php'];
const ATU_EXT = ['php', 'html', 'js', 'css', 'json', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'ico', 'woff', 'woff2', 'ttf', 'otf', 'txt', 'md', 'map'];
const ATU_PROTEGIDOS = ['app/config.php', 'app/chave-backup.php', 'app/chave-ia.php'];
const ATU_PASTAS_PROTEGIDAS = ['app/dados/', 'app/uploads/', 'app/backups/', 'app/posts/fontes/'];
const ATU_FUNCOES_BLOQUEADAS = ['system', 'exec', 'shell_exec', 'passthru', 'popen', 'proc_open', 'pcntl_exec', 'assert', 'create_function', 'dl', 'putenv', 'ini_set', 'set_include_path'];
const ATU_FUNCOES_ALERTA = ['file_put_contents', 'fopen', 'unlink', 'rename', 'rmdir', 'chmod', 'curl_exec', 'fsockopen', 'stream_socket_client', 'base64_decode', 'gzinflate', 'gzuncompress', 'str_rot13',
  'unserialize', 'mail', 'file_get_contents', 'copy', 'mkdir', 'move_uploaded_file', 'extract', 'parse_str', 'call_user_func', 'call_user_func_array', 'eval'];

function atuAdmin(): void { exigirPapel('admin'); }
function atuRaizSite(): string { return dirname(RAIZ_APP); }
function atuPasta(string $sub): string {
  $d = RAIZ_APP . '/dados/atualizacoes/' . $sub;
  if (!is_dir($d) && !@mkdir($d, 0750, true) && !is_dir($d)) erro(500, 'Não foi possível criar a pasta de atualizações.');
  if (!is_file(RAIZ_APP . '/dados/atualizacoes/.htaccess')) @file_put_contents(RAIZ_APP . '/dados/atualizacoes/.htaccess', "Require all denied\n");
  return $d;
}

/** Valida o caminho relativo de destino. Devolve motivo de bloqueio ou null. */
function atuCaminhoBloqueado(string $c): ?string {
  if ($c === '' || str_contains($c, "\0") || str_contains($c, '\\') || str_starts_with($c, '/') || preg_match('#(^|/)\.\.?(/|$)#', $c) || preg_match('#^[A-Za-z]:#', $c)) return 'caminho inválido';
  if (preg_match('#(^|/)\.#', $c)) return 'arquivo oculto não permitido';
  if (!in_array($c, ATU_RAIZ_PERMITIDA, true) && !array_filter(ATU_PREFIXOS, fn($p) => str_starts_with($c, $p))) return 'fora das pastas atualizáveis (app/, assets/, api/, index.php)';
  if (in_array($c, ATU_PROTEGIDOS, true)) return 'arquivo protegido (configuração/chave)';
  foreach (ATU_PASTAS_PROTEGIDAS as $p) if (str_starts_with($c, $p)) return 'pasta protegida';
  if (!in_array(strtolower(pathinfo($c, PATHINFO_EXTENSION)), ATU_EXT, true)) return 'tipo de arquivo não permitido';
  if (str_starts_with($c, 'assets/') && strtolower(pathinfo($c, PATHINFO_EXTENSION)) === 'php') return 'PHP não é permitido em assets/';
  return null;
}
/** Analisa o código PHP sem executá-lo: sintaxe (parser) e chamadas perigosas. Devolve [bloqueios, alertas]. */
function atuAnalisarPhp(string $codigo): array {
  $bloq = []; $alertas = [];
  try { $tokens = token_get_all($codigo, TOKEN_PARSE); }
  catch (ParseError $e) { return [['erro de sintaxe PHP: ' . $e->getMessage() . ' (linha ' . $e->getLine() . ')'], []]; }
  $n = count($tokens);
  for ($i = 0; $i < $n; $i++) {
    $t = $tokens[$i];
    if ($t === '`') { $bloq[] = 'execução de comando por crase (`) na linha ?'; continue; }
    if (!is_array($t)) continue;
    if ($t[0] === T_EVAL) { $bloq[] = "eval() na linha {$t[2]}"; continue; }
    if ($t[0] === T_STRING) {
      $f = strtolower($t[1]);
      $j = $i + 1; while ($j < $n && is_array($tokens[$j]) && in_array($tokens[$j][0], [T_WHITESPACE, T_COMMENT], true)) $j++;
      $chamada = ($tokens[$j] ?? null) === '(';
      $k = $i - 1; while ($k >= 0 && is_array($tokens[$k]) && $tokens[$k][0] === T_WHITESPACE) $k--;
      $membro = $k >= 0 && is_array($tokens[$k]) && in_array($tokens[$k][0], [T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_NULLSAFE_OBJECT_OPERATOR, T_FUNCTION], true);
      if ($chamada && !$membro && in_array($f, ATU_FUNCOES_BLOQUEADAS, true)) $bloq[] = "{$f}() na linha {$t[2]}";
      elseif ($chamada && !$membro && in_array($f, ATU_FUNCOES_ALERTA, true)) $alertas[$f] = ($alertas[$f] ?? 0) + 1;
    }
    if (in_array($t[0], [T_INCLUDE, T_INCLUDE_ONCE, T_REQUIRE, T_REQUIRE_ONCE], true)) {
      $trecho = ''; for ($j = $i + 1; $j < min($n, $i + 8); $j++) $trecho .= is_array($tokens[$j]) ? $tokens[$j][1] : $tokens[$j];
      if (preg_match('#https?://#i', $trecho)) $bloq[] = "include de endereço externo na linha {$t[2]}";
    }
  }
  $al = [];
  foreach ($alertas as $f => $q) $al[] = "usa {$f}() ($q×)";
  return [$bloq, $al];
}

/** Análise completa de um pacote (sem extrair nada em disco e sem executar código). */
function atuAnalisar(string $zipPath): array {
  $r = ['manifesto' => null, 'arquivos' => [], 'remover' => [], 'migracoes' => [], 'bloqueios' => [], 'alertas' => [], 'resumo' => ['novos' => 0, 'alterados' => 0, 'iguais' => 0, 'removidos' => 0, 'php' => 0], 'risco' => 'baixo'];
  if (!class_exists('ZipArchive')) { $r['bloqueios'][] = 'A extensão ZIP do PHP não está disponível neste servidor.'; $r['risco'] = 'alto'; return $r; }
  $z = new ZipArchive();
  if ($z->open($zipPath) !== true) { $r['bloqueios'][] = 'O arquivo não é um ZIP válido.'; $r['risco'] = 'alto'; return $r; }
  if ($z->numFiles > ATU_MAX_ENTRADAS) { $r['bloqueios'][] = 'Pacote com arquivos demais (limite ' . ATU_MAX_ENTRADAS . ').'; $z->close(); $r['risco'] = 'alto'; return $r; }
  $manifJson = $z->getFromName('atualizacao.json');
  $m = $manifJson !== false ? json_decode($manifJson, true) : null;
  if (!is_array($m) || !preg_match('/^[\w .\-]{2,120}$/u', (string)($m['nome'] ?? '')) || !preg_match('/^[0-9A-Za-z.\-+]{1,40}$/', (string)($m['versao'] ?? ''))) {
    $r['bloqueios'][] = 'atualizacao.json ausente ou inválido (precisa de "nome" e "versao").';
  } else $r['manifesto'] = ['nome' => $m['nome'], 'versao' => (string)$m['versao'], 'descricao' => mb_substr((string)($m['descricao'] ?? ''), 0, 500)];
  $total = 0; $raiz = atuRaizSite(); $maiorMig = 0;
  foreach (glob(RAIZ_APP . '/migracoes/*.php') ?: [] as $f) $maiorMig = max($maiorMig, (int)basename($f));
  for ($i = 0; $i < $z->numFiles; $i++) {
    $st = $z->statIndex($i);
    $nome = (string)$st['name'];
    if (str_ends_with($nome, '/')) continue;
    if ($nome === 'atualizacao.json' || preg_match('#^(LEIA-?ME|README)[^/]*$#i', $nome)) continue;
    if (!str_starts_with($nome, 'arquivos/')) { $r['alertas'][] = "Entrada ignorada (fora de arquivos/): $nome"; continue; }
    $dest = substr($nome, 9);
    $z->getExternalAttributesIndex($i, $opsys, $attr);
    $item = ['caminho' => $dest, 'acao' => 'novo', 'tamanho' => (int)$st['size'], 'sha256' => null, 'riscos' => [], 'bloqueado' => false];
    $motivo = atuCaminhoBloqueado($dest);
    if ($opsys === ZipArchive::OPSYS_UNIX && (($attr >> 16) & 0xF000) === 0xA000) $motivo = 'link simbólico não permitido';
    if ($st['size'] > ATU_MAX_ARQUIVO) $motivo = 'arquivo grande demais';
    if ($st['comp_size'] > 0 && $st['size'] / $st['comp_size'] > 300 && $st['size'] > 1048576) $motivo = 'taxa de compressão suspeita (zip bomb)';
    $total += (int)$st['size'];
    if ($motivo) { $item['bloqueado'] = true; $item['riscos'][] = "BLOQUEADO: $motivo"; $r['bloqueios'][] = "$dest — $motivo"; $r['arquivos'][] = $item; continue; }
    $conteudo = $z->getFromIndex($i);
    if ($conteudo === false) { $item['bloqueado'] = true; $item['riscos'][] = 'BLOQUEADO: não foi possível ler'; $r['bloqueios'][] = "$dest — ilegível"; $r['arquivos'][] = $item; continue; }
    $item['sha256'] = hash('sha256', $conteudo);
    $atual = $raiz . '/' . $dest;
    if (is_file($atual)) { $item['acao'] = hash_file('sha256', $atual) === $item['sha256'] ? 'igual' : 'alterado'; } else $item['acao'] = 'novo';
    $ext = strtolower(pathinfo($dest, PATHINFO_EXTENSION));
    if (preg_match('/sk-ant-[A-Za-z0-9_\-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/', $conteudo)) { $item['bloqueado'] = true; $item['riscos'][] = 'BLOQUEADO: contém chave/credencial'; $r['bloqueios'][] = "$dest — contém chave ou credencial"; }
    if ($ext === 'php') {
      $r['resumo']['php']++;
      [$b, $a] = atuAnalisarPhp($conteudo);
      foreach ($b as $x) { $item['bloqueado'] = true; $item['riscos'][] = "BLOQUEADO: $x"; $r['bloqueios'][] = "$dest — $x"; }
      foreach ($a as $x) $item['riscos'][] = "alerta: $x";
      if (preg_match('#^app/migracoes/(\d+)_#', $dest, $mm)) {
        $r['migracoes'][] = $dest;
        if ($item['acao'] === 'alterado') { $item['bloqueado'] = true; $item['riscos'][] = 'BLOQUEADO: altera migração já existente'; $r['bloqueios'][] = "$dest — altera migração existente"; }
        elseif ((int)$mm[1] <= $maiorMig) { $item['bloqueado'] = true; $item['riscos'][] = 'BLOQUEADO: número de migração não é maior que as existentes'; $r['bloqueios'][] = "$dest — numeração de migração inválida"; }
        else $item['riscos'][] = 'alerta: altera a estrutura do banco (migração aditiva)';
        if (preg_match('/\b(DROP\s+(TABLE|DATABASE|COLUMN)|TRUNCATE|DELETE\s+FROM)\b/i', $conteudo)) { $item['bloqueado'] = true; $item['riscos'][] = 'BLOQUEADO: migração com comando destrutivo'; $r['bloqueios'][] = "$dest — migração destrutiva (DROP/TRUNCATE/DELETE)"; }
      }
    }
    $r['resumo'][match ($item['acao']) { 'novo' => 'novos', 'alterado' => 'alterados', default => 'iguais' }]++;
    $r['arquivos'][] = $item;
  }
  if ($total > ATU_MAX_TOTAL) $r['bloqueios'][] = 'Tamanho total descompactado acima do limite.';
  foreach ((array)($m['remover'] ?? []) as $rem) {
    $rem = (string)$rem; $mot = atuCaminhoBloqueado($rem);
    if ($mot) { $r['bloqueios'][] = "remover $rem — $mot"; continue; }
    if (is_file($raiz . '/' . $rem)) { $r['remover'][] = $rem; $r['resumo']['removidos']++; } else $r['alertas'][] = "Arquivo a remover não existe: $rem";
  }
  $z->close();
  if (!$r['arquivos'] && !$r['remover'] && !$r['bloqueios']) $r['bloqueios'][] = 'O pacote não contém arquivos em arquivos/.';
  if ($r['bloqueios']) $r['risco'] = 'alto';
  elseif ($r['migracoes'] || $r['resumo']['php'] > 0 && array_filter($r['arquivos'], fn($a) => array_filter($a['riscos'], fn($x) => str_starts_with($x, 'alerta')))) $r['risco'] = 'medio';
  return $r;
}

function atuRegistrar(string $acao, ?string $pacote, bool $ok, array $det, ?string $backup = null): void {
  Db::inserir('atualizacoes_historico', ['pacote_id' => $pacote, 'acao' => $acao, 'sucesso' => $ok ? 1 : 0, 'detalhes' => json_encode($det, JSON_UNESCAPED_UNICODE), 'backup_arquivo' => $backup, 'usuario_id' => Ctx::$uid]);
}
function atuBuscar(string $id): array {
  return Db::um('SELECT * FROM atualizacoes_pacotes WHERE id = :i AND confeitaria_id = @cid', ['i' => postsUuid($id) ?? '']) ?? erro(404, 'Pacote não encontrado.');
}
function atuResumoPacote(array $p, bool $completo = false): array {
  $a = json_decode((string)$p['analise'], true) ?: [];
  $o = ['id' => $p['id'], 'nome' => $p['nome'], 'versao' => $p['versao'], 'descricao' => $p['descricao'], 'status' => $p['status'], 'risco' => $p['risco'], 'tamanho' => (int)$p['tamanho'], 'sha256' => $p['sha256'],
    'enviado_em' => $p['created_at'], 'aprovado_em' => $p['aprovado_em'], 'aplicado_em' => $p['aplicado_em'], 'revertido_em' => $p['revertido_em'], 'erro' => $p['erro'],
    'resumo' => $a['resumo'] ?? null, 'bloqueios' => count($a['bloqueios'] ?? [])];
  if ($completo) $o['analise'] = $a;
  return $o;
}

/** Restaura os arquivos salvos em backups/<id>/ e remove os criados pela atualização. Devolve contagens. */
function atuRestaurarArquivos(string $dirBackup): array {
  $man = json_decode((string)@file_get_contents($dirBackup . '/manifesto.json'), true);
  if (!is_array($man)) throw new RuntimeException('Manifesto de reversão ausente.');
  $raiz = atuRaizSite(); $rest = 0; $rem = 0;
  foreach ($man['arquivos'] as $a) {
    $dest = $raiz . '/' . $a['caminho'];
    if (atuCaminhoBloqueado($a['caminho'])) continue;
    if ($a['existia']) {
      $orig = $dirBackup . '/arquivos/' . $a['caminho'];
      if (!is_file($orig)) throw new RuntimeException('Cópia de segurança ausente: ' . $a['caminho']);
      if (!is_dir(dirname($dest))) @mkdir(dirname($dest), 0755, true);
      $tmp = $dest . '.rev' . bin2hex(random_bytes(3));
      if (!copy($orig, $tmp) || !rename($tmp, $dest)) { @unlink($tmp); throw new RuntimeException('Falha ao restaurar ' . $a['caminho']); }
      $rest++;
    } elseif (is_file($dest)) { @unlink($dest); $rem++; }
    if (function_exists('opcache_invalidate')) @opcache_invalidate($dest, true);
  }
  return ['restaurados' => $rest, 'removidos' => $rem];
}

// ===================================================================== rotas
Rotas::get('/atualizacoes/pagina', function () { atuAdmin(); return new RespostaArquivo(dirname(__DIR__) . '/paginas/central-atualizacoes.html', 'text/html; charset=utf-8'); });

Rotas::get('/atualizacoes', function () {
  atuAdmin();
  $pacotes = array_map('atuResumoPacote', Db::todos('SELECT * FROM atualizacoes_pacotes WHERE confeitaria_id = @cid ORDER BY created_at DESC LIMIT 60'));
  $hist = Db::todos('SELECT h.acao, h.sucesso, h.detalhes, h.backup_arquivo, h.created_at, p.nome, p.versao FROM atualizacoes_historico h LEFT JOIN atualizacoes_pacotes p ON p.id = h.pacote_id
    WHERE h.confeitaria_id = @cid ORDER BY h.created_at DESC LIMIT 40');
  foreach ($hist as &$h) $h['detalhes'] = json_decode((string)$h['detalhes'], true); unset($h);
  $versao = Db::valor("SELECT versao FROM atualizacoes_pacotes WHERE confeitaria_id = @cid AND status = 'aplicado' ORDER BY aplicado_em DESC LIMIT 1");
  return ['versao_instalada' => $versao ?: 'base (sem pacotes aplicados)', 'schema_banco' => versaoAtualBanco(Db::pdo()), 'extensoes' => extensoesCarregadas(), 'zip' => class_exists('ZipArchive'),
    'pode_aplicar' => administradorPrincipal(), 'pacotes' => $pacotes, 'historico' => $hist];
});
Rotas::get('/atualizacoes/{id}', function ($a) { atuAdmin(); return atuResumoPacote(atuBuscar($a['id']), true); });

Rotas::post('/atualizacoes', function () {
  atuAdmin();
  postsLimiteTaxa('atu_envio', 5);
  if (!$_FILES && !$_POST && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) erro(413, 'Pacote muito grande (máximo 30 MB).');
  $f = $_FILES['pacote'] ?? null;
  if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) erro(400, 'Envie o arquivo .zip do pacote.');
  if (in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $f['size'] > ATU_MAX_ZIP) erro(413, 'Pacote muito grande (máximo 30 MB).');
  if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) erro(400, 'Falha no envio do pacote.');
  $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: '';
  if (!in_array($mime, ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'], true) || file_get_contents($f['tmp_name'], false, null, 0, 4) !== "PK\x03\x04") erro(400, 'O arquivo enviado não é um pacote ZIP.');
  $id = uuid(); $nomeArq = $id . '.zip';
  $dest = atuPasta('pacotes') . '/' . $nomeArq;
  if (!move_uploaded_file($f['tmp_name'], $dest)) erro(500, 'Não foi possível guardar o pacote.');
  @chmod($dest, 0640);
  $an = atuAnalisar($dest);
  $m = $an['manifesto'] ?? ['nome' => mb_substr(preg_replace('/[^\w .\-]/u', '', (string)$f['name']), 0, 100) ?: 'pacote', 'versao' => '?', 'descricao' => ''];
  $status = $an['bloqueios'] ? 'reprovado' : 'analisado';
  Db::inserir('atualizacoes_pacotes', ['id' => $id, 'nome' => $m['nome'], 'versao' => $m['versao'], 'descricao' => $m['descricao'] ?: null, 'arquivo' => $nomeArq, 'tamanho' => filesize($dest),
    'sha256' => hash_file('sha256', $dest), 'status' => $status, 'risco' => $an['risco'], 'analise' => json_encode($an, JSON_UNESCAPED_UNICODE), 'enviado_por' => Ctx::$uid]);
  atuRegistrar('analise', $id, !$an['bloqueios'], ['risco' => $an['risco'], 'bloqueios' => count($an['bloqueios']), 'resumo' => $an['resumo']]);
  criado(); auditar('atualizacao_enviar', 'atualizacoes', $id, null, ['status' => $status, 'risco' => $an['risco']]);
  return atuResumoPacote(atuBuscar($id), true);
});
Rotas::post('/atualizacoes/{id}/aprovar', function ($a) {
  atuAdmin();
  $p = atuBuscar($a['id']);
  if ($p['status'] !== 'analisado') erro(409, $p['status'] === 'reprovado' ? 'Pacote reprovado pela análise: corrija os bloqueios e envie novamente.' : 'Este pacote não está aguardando aprovação.');
  $dest = atuPasta('pacotes') . '/' . $p['arquivo'];
  if (!is_file($dest) || hash_file('sha256', $dest) !== $p['sha256']) erro(409, 'O arquivo do pacote foi alterado desde a análise. Envie novamente.');
  if (($an = atuAnalisar($dest))['bloqueios']) erro(409, 'A nova análise encontrou bloqueios. Pacote não aprovado.');
  Db::atualizar('atualizacoes_pacotes', $p['id'], ['status' => 'aprovado', 'aprovado_por' => Ctx::$uid, 'aprovado_em' => agoraUTC()]);
  atuRegistrar('aprovacao', $p['id'], true, ['risco' => $p['risco']]);
  auditar('atualizacao_aprovar', 'atualizacoes', $p['id']);
  return atuResumoPacote(atuBuscar($p['id']));
});
Rotas::post('/atualizacoes/{id}/aplicar', function ($a) {
  atuAdmin();
  if (!administradorPrincipal()) erro(403, 'Somente o administrador principal pode aplicar atualizações.');
  $p = atuBuscar($a['id']);
  if ($p['status'] !== 'aprovado') erro(409, 'Aprove o pacote antes de aplicar.');
  $senha = (string)(Req::$corpo['senha'] ?? '');
  $hash = (string)Db::valor('SELECT senha_hash FROM usuarios WHERE id = :u', ['u' => Ctx::$uid]);
  if ($senha === '' || !password_verify($senha, $hash)) { auditar('atualizacao_aplicar_negada', 'atualizacoes', $p['id'], 'senha incorreta'); erro(403, 'Senha incorreta. Confirme com a sua senha para aplicar.'); }
  if (($p['risco'] === 'medio' || $p['risco'] === 'alto') && empty(Req::$corpo['confirmo_risco'])) erro(409, 'Este pacote tem risco ' . $p['risco'] . '. Marque a confirmação de risco para continuar.');
  @set_time_limit(0);
  $pdo = Db::pdo();
  if (!(int)$pdo->query("SELECT GET_LOCK('vdc_atualizacao', 0)")->fetchColumn()) erro(409, 'Outra atualização está em andamento.');
  $dirBk = null; $iniciou = false;
  try {
    $zipPath = atuPasta('pacotes') . '/' . $p['arquivo'];
    if (!is_file($zipPath) || hash_file('sha256', $zipPath) !== $p['sha256']) erro(409, 'O arquivo do pacote foi alterado desde a análise.');
    $an = atuAnalisar($zipPath);
    if ($an['bloqueios']) erro(409, 'A análise agora encontrou bloqueios. Atualização cancelada.');
    // 1) backup completo (banco + arquivos) ANTES de qualquer alteração
    try { $bk = executarBackup('pre_atualizacao', Ctx::$uid); }
    catch (Throwable $e) { atuRegistrar('aplicar', $p['id'], false, ['etapa' => 'backup', 'erro' => $e->getMessage()]); return ['ok' => false, 'erro' => 'Backup de segurança falhou; nada foi alterado: ' . $e->getMessage()]; }
    // 2) cópia dos arquivos que serão substituídos/removidos
    $dirBk = atuPasta('backups') . '/' . $p['id']; @mkdir($dirBk . '/arquivos', 0750, true);
    $raiz = atuRaizSite(); $lista = [];
    $z = new ZipArchive(); $z->open($zipPath);
    $alvos = [];
    foreach ($an['arquivos'] as $it) if ($it['acao'] !== 'igual') $alvos[$it['caminho']] = 'gravar';
    foreach ($an['remover'] as $rem) $alvos[$rem] = 'remover';
    foreach ($alvos as $c => $op) {
      $existia = is_file($raiz . '/' . $c);
      if ($existia) { $d = $dirBk . '/arquivos/' . $c; @mkdir(dirname($d), 0750, true); if (!copy($raiz . '/' . $c, $d)) throw new RuntimeException("Não foi possível guardar a cópia de $c"); }
      $lista[] = ['caminho' => $c, 'existia' => $existia, 'sha_antes' => $existia ? hash_file('sha256', $raiz . '/' . $c) : null, 'op' => $op];
    }
    file_put_contents($dirBk . '/manifesto.json', json_encode(['pacote' => $p['id'], 'quando' => gmdate('c'), 'backup' => $bk['arquivo'] ?? null, 'arquivos' => $lista], JSON_UNESCAPED_UNICODE));
    Db::atualizar('atualizacoes_pacotes', $p['id'], ['status' => 'aplicando']);
    $iniciou = true;
    // 3) gravação atômica (arquivo temporário + rename)
    $gravados = 0; $removidos = 0;
    foreach ($alvos as $c => $op) {
      $dest = $raiz . '/' . $c;
      if ($op === 'remover') { if (is_file($dest) && !@unlink($dest)) throw new RuntimeException("Não foi possível remover $c"); $removidos++; }
      else {
        $conteudo = $z->getFromName('arquivos/' . $c);
        if ($conteudo === false) throw new RuntimeException("Arquivo ausente no pacote: $c");
        if (!is_dir(dirname($dest)) && !@mkdir(dirname($dest), 0755, true) && !is_dir(dirname($dest))) throw new RuntimeException("Não foi possível criar a pasta de $c");
        $tmp = $dest . '.upd' . bin2hex(random_bytes(3));
        if (file_put_contents($tmp, $conteudo) === false || !rename($tmp, $dest)) { @unlink($tmp); throw new RuntimeException("Não foi possível gravar $c"); }
        @chmod($dest, 0644); $gravados++;
      }
      if (function_exists('opcache_invalidate')) @opcache_invalidate($dest, true);
    }
    $z->close();
    // 4) verificação: integridade (hash), sintaxe PHP e migrações
    foreach ($an['arquivos'] as $it) if ($it['acao'] !== 'igual') {
      $dest = $raiz . '/' . $it['caminho'];
      if (!is_file($dest) || hash_file('sha256', $dest) !== $it['sha256']) throw new RuntimeException('Verificação de integridade falhou em ' . $it['caminho']);
      if (str_ends_with($it['caminho'], '.php')) { try { token_get_all((string)file_get_contents($dest), TOKEN_PARSE); } catch (ParseError $e) { throw new RuntimeException('Erro de sintaxe após gravar ' . $it['caminho']); } }
    }
    garantirMigracoes();
    Db::atualizar('atualizacoes_pacotes', $p['id'], ['status' => 'aplicado', 'aplicado_em' => agoraUTC(), 'erro' => null]);
    atuRegistrar('aplicar', $p['id'], true, ['gravados' => $gravados, 'removidos' => $removidos, 'migracoes' => $an['migracoes']], $bk['arquivo'] ?? null);
    auditar('atualizacao_aplicar', 'atualizacoes', $p['id'], null, ['gravados' => $gravados, 'removidos' => $removidos, 'backup' => $bk['arquivo'] ?? null]);
    return ['ok' => true, 'mensagem' => "Atualização aplicada: $gravados arquivo(s) gravado(s), $removidos removido(s). Backup de segurança: " . ($bk['arquivo'] ?? '-') . '.', 'pacote' => atuResumoPacote(atuBuscar($p['id']))];
  } catch (HttpErro $e) { throw $e;
  } catch (Throwable $e) {
    $msg = mb_substr($e->getMessage(), 0, 400); $rev = null;
    if ($iniciou && $dirBk) { try { $rev = atuRestaurarArquivos($dirBk); } catch (Throwable $e2) { $msg .= ' | ATENÇÃO: a reversão automática falhou: ' . $e2->getMessage(); } }
    Db::atualizar('atualizacoes_pacotes', $p['id'], ['status' => 'falhou', 'erro' => $msg]);
    atuRegistrar('aplicar', $p['id'], false, ['erro' => $msg, 'reversao_automatica' => $rev]);
    auditar('atualizacao_falhou', 'atualizacoes', $p['id'], null, ['erro' => $msg]);
    return ['ok' => false, 'erro' => 'A atualização falhou e os arquivos foram restaurados automaticamente. Motivo: ' . $msg];
  } finally { $pdo->query("SELECT RELEASE_LOCK('vdc_atualizacao')"); }
});
Rotas::post('/atualizacoes/{id}/reverter', function ($a) {
  atuAdmin();
  if (!administradorPrincipal()) erro(403, 'Somente o administrador principal pode reverter atualizações.');
  $p = atuBuscar($a['id']);
  if ($p['status'] !== 'aplicado') erro(409, 'Só é possível reverter um pacote aplicado.');
  $ultimo = Db::valor("SELECT id FROM atualizacoes_pacotes WHERE confeitaria_id = @cid AND status = 'aplicado' ORDER BY aplicado_em DESC, created_at DESC LIMIT 1");
  if ($ultimo !== $p['id']) erro(409, 'Reverta primeiro a atualização aplicada mais recentemente.');
  $hash = (string)Db::valor('SELECT senha_hash FROM usuarios WHERE id = :u', ['u' => Ctx::$uid]);
  if (!password_verify((string)(Req::$corpo['senha'] ?? ''), $hash)) { auditar('atualizacao_reverter_negada', 'atualizacoes', $p['id'], 'senha incorreta'); erro(403, 'Senha incorreta.'); }
  $pdo = Db::pdo();
  if (!(int)$pdo->query("SELECT GET_LOCK('vdc_atualizacao', 0)")->fetchColumn()) erro(409, 'Outra atualização está em andamento.');
  try {
    $r = atuRestaurarArquivos(atuPasta('backups') . '/' . $p['id']);
    Db::atualizar('atualizacoes_pacotes', $p['id'], ['status' => 'revertido', 'revertido_em' => agoraUTC()]);
    atuRegistrar('reverter', $p['id'], true, $r);
    auditar('atualizacao_reverter', 'atualizacoes', $p['id'], null, $r);
    return ['ok' => true, 'mensagem' => "Arquivos restaurados ({$r['restaurados']}) e arquivos novos removidos ({$r['removidos']}). O banco não é alterado pela reversão: use o backup, se necessário.", 'pacote' => atuResumoPacote(atuBuscar($p['id']))];
  } catch (Throwable $e) {
    atuRegistrar('reverter', $p['id'], false, ['erro' => $e->getMessage()]);
    return ['ok' => false, 'erro' => 'A reversão falhou: ' . mb_substr($e->getMessage(), 0, 300)];
  } finally { $pdo->query("SELECT RELEASE_LOCK('vdc_atualizacao')"); }
});
Rotas::del('/atualizacoes/{id}', function ($a) {
  atuAdmin();
  $p = atuBuscar($a['id']);
  if (in_array($p['status'], ['aplicado', 'aplicando'], true)) erro(409, 'Não é possível excluir um pacote aplicado. Reverta antes.');
  @unlink(atuPasta('pacotes') . '/' . $p['arquivo']);
  Db::exec('DELETE FROM atualizacoes_pacotes WHERE id = :i AND confeitaria_id = @cid', ['i' => $p['id']]);
  auditar('atualizacao_excluir', 'atualizacoes', $p['id'], null, ['nome' => $p['nome'], 'versao' => $p['versao']]);
  return ['ok' => true];
});

/** Comandos e capacidades da equipe de IA (informativo; os comandos são enviados na Central de IA / chat do gerente). */
Rotas::get('/atualizacoes/capacidades/equipe', function () {
  atuAdmin();
  $ag = [];
  foreach (Db::todos('SELECT agente, ativo, modo, modelo FROM ia_agentes WHERE confeitaria_id = @cid ORDER BY agente') as $r) $ag[$r['agente']] = $r;
  $cat = [
    'gerente' => ['Coordena a equipe, recebe comandos do administrador e cria tarefas para os outros agentes.', ['"Peça à financeira um resumo do mês"', '"Revise os pedidos pendentes"'], 'Cria tarefas; não paga, não apaga, não altera permissões.'],
    'atendimento' => ['Escreve rascunhos de resposta para clientes.', ['"Responder o atendimento #123"'], 'Só gera rascunhos; o envio depende de aprovação humana.'],
    'financeira' => ['Analisa receitas/despesas e sugere classificações.', ['"Relatório financeiro da semana"'], 'Consulta e sugere; aplicar classificações exige confirmação.'],
    'auditora' => ['Revisa o trabalho dos outros agentes e a trilha de auditoria.', ['"Auditoria geral de hoje"'], 'Somente leitura.'],
    'testes' => ['Executa verificações de saúde e baterias de testes quando o servidor permite.', ['"Rodar verificação de saúde"'], 'Limitado pelo servidor (funções de execução desativadas na hospedagem compartilhada).'],
    'manutencao' => ['Monitora erros e propõe correções para revisão.', ['"Analisar erros recentes"'], 'Propõe correções; nada é aplicado sem aprovação (Central de Atualizações).'],
    'marketing' => ['Gerador Inteligente de Posts: analisa referências e escreve legendas e textos de arte com dados reais do catálogo.', ['Use a página "Gerador Inteligente de Posts"'], 'Gera apenas rascunhos; não publica em redes sociais; preços vêm sempre do catálogo.'],
  ];
  $o = [];
  foreach ($cat as $k => [$desc, $ex, $lim]) $o[] = ['agente' => $k, 'descricao' => $desc, 'exemplos' => $ex, 'limites' => $lim, 'ativo' => isset($ag[$k]) ? (bool)$ag[$k]['ativo'] : ($k === 'marketing'), 'modo' => $ag[$k]['modo'] ?? null];
  return ['agentes' => $o, 'regras' => ['Nenhum agente recebe ferramenta que pague, apague dados ou altere permissões.', 'A IA nunca acessa a chave da Anthropic: a chamada é feita pelo servidor.', 'Alterações de código só entram pela Central de Atualizações, com análise, aprovação, backup e reversão.']];
});

// ---- Chave da IA (Anthropic): gravada em app/chave-ia.php (fora do alcance do navegador); nunca é exibida nem registrada.
Rotas::get('/atualizacoes/chave-ia/estado', function () { atuAdmin(); return ['configurada' => IA::configurada(), 'arquivo' => is_file(RAIZ_APP . '/chave-ia.php')]; });
Rotas::post('/atualizacoes/chave-ia', function () {
  atuAdmin();
  $hash = (string)Db::valor('SELECT senha_hash FROM usuarios WHERE id = :u', ['u' => Ctx::$uid]);
  if (!password_verify((string)(Req::$corpo['senha'] ?? ''), $hash)) { auditar('chave_ia_negada', 'sistema', null, 'senha incorreta'); erro(403, 'Senha incorreta.'); }
  $arq = RAIZ_APP . '/chave-ia.php';
  if (!empty(Req::$corpo['remover'])) { if (is_file($arq)) @unlink($arq); auditar('chave_ia_removida', 'sistema', null, null); return ['ok' => true, 'configurada' => false]; }
  $k = trim((string)(Req::$corpo['chave'] ?? ''));
  if (!preg_match('/^sk-ant-[A-Za-z0-9_\-]{20,300}$/', $k)) erro(400, 'Chave inválida. Ela começa com "sk-ant-" e não tem espaços.');
  $conteudo = "<?php\n// Gerado pela Central de Atualizações. Não compartilhe.\nreturn " . var_export(['IA_ANTHROPIC_CHAVE' => $k], true) . ";\n";
  if (@file_put_contents($arq, $conteudo, LOCK_EX) === false) erro(500, 'Não foi possível gravar o arquivo da chave.');
  @chmod($arq, 0640);
  auditar('chave_ia_salva', 'sistema', null, 'valor não registrado');
  return ['ok' => true, 'configurada' => true];
});
