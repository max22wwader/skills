<?php
/**
 * Núcleo da Central de Segurança: IP confiável, eventos de autenticação, sessões, MFA (TOTP),
 * restrição por IP, política de segurança, e-mail e chaves de API.
 * Nada aqui registra, devolve ou envia senhas, tokens ou segredos em texto puro.
 */
declare(strict_types=1);

// ===================================================================== IP DO CLIENTE
/** IP do cliente. Só confia em X-Forwarded-For quando a conexão vem de um proxy listado em config.php ('proxies_confiaveis'). */
function ipCliente(): string {
  $remoto = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
  $confiaveis = config()['proxies_confiaveis'] ?? [];
  if (!$confiaveis || !is_array($confiaveis) || !ipEmLista($remoto, $confiaveis)) return $remoto;
  $cadeia = array_map('trim', explode(',', (string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')));
  // Percorre da direita para a esquerda: o primeiro endereço que não é proxy confiável é o cliente
  for ($i = count($cadeia) - 1; $i >= 0; $i--) {
    $ip = $cadeia[$i];
    if (!filter_var($ip, FILTER_VALIDATE_IP)) return $remoto;
    if (!ipEmLista($ip, $confiaveis)) return $ip;
  }
  return $remoto;
}

function cidrValido(string $c): bool {
  $partes = explode('/', $c, 2);
  if (!filter_var($partes[0], FILTER_VALIDATE_IP)) return false;
  if (isset($partes[1])) {
    if (!ctype_digit($partes[1])) return false;
    $max = str_contains($partes[0], ':') ? 128 : 32;
    if ((int)$partes[1] > $max) return false;
  }
  return true;
}
function ipNoCidr(string $ip, string $cidr): bool {
  [$base, $bits] = array_pad(explode('/', $cidr, 2), 2, null);
  $a = @inet_pton($ip); $b = @inet_pton((string)$base);
  if ($a === false || $b === false || strlen($a) !== strlen($b)) return false;
  $bits = $bits === null ? strlen($a) * 8 : (int)$bits;
  $bytes = intdiv($bits, 8); $resto = $bits % 8;
  if ($bytes && substr($a, 0, $bytes) !== substr($b, 0, $bytes)) return false;
  if ($resto) {
    $mascara = (0xFF << (8 - $resto)) & 0xFF;
    return (ord($a[$bytes]) & $mascara) === (ord($b[$bytes]) & $mascara);
  }
  return true;
}
function ipEmLista(string $ip, array $lista): bool {
  foreach ($lista as $c) if (is_string($c) && cidrValido($c) && ipNoCidr($ip, $c)) return true;
  return false;
}

function tipoDispositivo(string $ua): string {
  if (preg_match('/bot|crawl|spider|curl|wget|python|httpclient|postman/i', $ua)) return 'automatizado';
  if (preg_match('/iPad|Tablet/i', $ua)) return 'tablet';
  if (preg_match('/Mobile|Android|iPhone/i', $ua)) return 'celular';
  return $ua === '' ? 'desconhecido' : 'computador';
}
function userAgentAtual(): string { return mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255); }

function mascararEmail(string $e): string {
  $e = mb_strtolower(trim($e));
  if (!str_contains($e, '@')) return mb_substr($e, 0, 1) . '***';
  [$u, $d] = explode('@', $e, 2);
  return mb_substr($u, 0, 1) . '***@' . mb_substr($d, 0, 60);
}

// ===================================================================== CRIPTOGRAFIA DE SEGREDOS (MFA)
/** Chave derivada da chave dos backups (HKDF) para cada finalidade; nunca sai do servidor. */
function chaveApp(string $contexto): string { return hash_hkdf('sha256', chaveBackup(), 32, 'souzagourmet:' . $contexto); }
function cifrarSegredo(string $claro, string $contexto): string {
  $iv = random_bytes(12);
  $ct = openssl_encrypt($claro, 'aes-256-gcm', chaveApp($contexto), OPENSSL_RAW_DATA, $iv, $tag);
  if ($ct === false) throw new RuntimeException('Falha ao cifrar o segredo.');
  return base64_encode($iv . $tag . $ct);
}
function decifrarSegredo(string $b64, string $contexto): ?string {
  $bin = base64_decode($b64, true);
  if ($bin === false || strlen($bin) < 29) return null;
  $r = openssl_decrypt(substr($bin, 28), 'aes-256-gcm', chaveApp($contexto), OPENSSL_RAW_DATA, substr($bin, 0, 12), substr($bin, 12, 16));
  return $r === false ? null : $r;
}

// ===================================================================== TOTP (RFC 6238)
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Codificar(string $bin): string {
  $bits = ''; foreach (str_split($bin) as $c) $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT);
  $out = ''; foreach (str_split($bits, 5) as $g) $out .= BASE32[bindec(str_pad($g, 5, '0'))];
  return $out;
}
function base32Decodificar(string $s): string {
  $bits = ''; foreach (str_split(strtoupper(preg_replace('/[^A-Za-z2-7]/', '', $s))) as $c) { $p = strpos(BASE32, $c); if ($p !== false) $bits .= str_pad(decbin($p), 5, '0', STR_PAD_LEFT); }
  $out = ''; foreach (str_split($bits, 8) as $g) if (strlen($g) === 8) $out .= chr(bindec($g));
  return $out;
}
function totpCodigo(string $segredoBin, int $passo): string {
  $h = hash_hmac('sha1', pack('J', $passo), $segredoBin, true);
  $o = ord($h[19]) & 0x0F;
  $n = ((ord($h[$o]) & 0x7F) << 24) | (ord($h[$o + 1]) << 16) | (ord($h[$o + 2]) << 8) | ord($h[$o + 3]);
  return str_pad((string)($n % 1000000), 6, '0', STR_PAD_LEFT);
}
/** Confere o código (tolerância de ±1 passo de 30 s) e devolve o passo usado, ou null. */
function totpConferir(string $segredoBase32, string $codigo, ?int $ultimoPasso = null): ?int {
  $codigo = preg_replace('/\s+/', '', $codigo);
  if (!preg_match('/^\d{6}$/', $codigo)) return null;
  $bin = base32Decodificar($segredoBase32);
  $agora = intdiv(time(), 30);
  for ($d = -1; $d <= 1; $d++) {
    $p = $agora + $d;
    if ($ultimoPasso !== null && $p <= $ultimoPasso) continue; // um código só vale uma vez
    if (hash_equals(totpCodigo($bin, $p), $codigo)) return $p;
  }
  return null;
}

/** Verifica o segundo fator de um usuário: código TOTP ou código de emergência (uso único). */
function mfaVerificar(array $u, string $codigo): bool {
  if (empty($u['mfa_ativo']) || empty($u['mfa_segredo'])) return true;
  $codigo = trim($codigo);
  if ($codigo === '') return false;
  $segredo = decifrarSegredo((string)$u['mfa_segredo'], 'mfa');
  if ($segredo !== null && ($p = totpConferir($segredo, $codigo, $u['mfa_ultimo_passo'] !== null ? (int)$u['mfa_ultimo_passo'] : null)) !== null) {
    Db::exec('UPDATE usuarios SET mfa_ultimo_passo = :p WHERE id = :id', ['p' => $p, 'id' => $u['id']]);
    return true;
  }
  // Código de emergência (xxxxx-xxxxx): consumido ao ser usado
  $h = hash('sha256', strtolower(preg_replace('/\s+/', '', $codigo)));
  $lista = json_decode((string)($u['mfa_codigos_reserva'] ?? '[]'), true) ?: [];
  $i = array_search($h, $lista, true);
  if ($i !== false) {
    unset($lista[$i]);
    Db::exec('UPDATE usuarios SET mfa_codigos_reserva = :l WHERE id = :id', ['l' => json_encode(array_values($lista)), 'id' => $u['id']]);
    return true;
  }
  return false;
}

// ===================================================================== POLÍTICA DE SEGURANÇA
const SEG_PADRAO = ['retencao_dias' => '180', 'sessao_admin_min' => '120', 'exigir_mfa_admin' => '0', 'ip_restrito' => '0'];
function configSeguranca(?string $cid = null): array {
  $cid ??= Ctx::$cid;
  static $cache = [];
  if ($cid === null) return SEG_PADRAO;
  if (!isset($cache[$cid])) {
    $r = SEG_PADRAO;
    foreach (Db::todos('SELECT chave, valor FROM config_seguranca WHERE confeitaria_id = :c', ['c' => $cid]) as $l) if (isset($r[$l['chave']])) $r[$l['chave']] = $l['valor'];
    $cache[$cid] = $r;
  }
  return $cache[$cid];
}
function gravarConfigSeguranca(string $chave, string $valor): void {
  if (!isset(SEG_PADRAO[$chave])) throw new InvalidArgumentException('Configuração desconhecida.');
  Db::exec('REPLACE INTO config_seguranca (confeitaria_id, chave, valor, atualizado_por) VALUES (@cid, :k, :v, @uid)', ['k' => $chave, 'v' => $valor]);
}
function ipAutorizado(string $cid, string $ip): bool {
  $lista = array_column(Db::todos('SELECT cidr FROM ips_autorizados WHERE confeitaria_id = :c', ['c' => $cid]), 'cidr');
  return ipEmLista($ip, $lista);
}

// ===================================================================== EVENTOS DE AUTENTICAÇÃO
/**
 * Registra um evento fora da transação da requisição (para que falhas e bloqueios, que desfazem a requisição, fiquem gravados).
 * Nunca recebe senhas, tokens ou códigos: apenas o tipo, o resultado e um texto curto.
 */
function eventoAuth(string $tipo, string $resultado, ?string $usuarioId = null, ?string $cid = null, ?string $email = null,
                    ?string $detalhes = null, bool $suspeito = false, ?string $sessaoId = null): void {
  $ua = userAgentAtual();
  try {
    Db::confirmar();
    Db::exec('INSERT INTO eventos_autenticacao (confeitaria_id, usuario_id, tipo, resultado, sessao_id, email_mascarado, ip, user_agent, dispositivo, detalhes, suspeito)
              VALUES (:c, :u, :t, :r, :s, :e, :ip, :ua, :d, :det, :sus)',
      ['c' => $cid, 'u' => $usuarioId, 't' => $tipo, 'r' => $resultado, 's' => $sessaoId, 'e' => $email !== null ? mascararEmail($email) : null,
       'ip' => mb_substr(ip(), 0, 45), 'ua' => $ua, 'd' => tipoDispositivo($ua), 'det' => $detalhes !== null ? mb_substr($detalhes, 0, 255) : null, 'sus' => $suspeito ? 1 : 0]);
  } catch (Throwable $e) {
    error_log('[seguranca] evento não registrado: ' . $e->getMessage());
  } finally {
    try { Db::iniciar(); } catch (Throwable) {}
  }
}

/** Depois de uma falha: detecta varredura de credenciais (muitas falhas do mesmo IP em 15 minutos). */
function avaliarSuspeitaFalhas(): void {
  $ip = ip();
  $n = (int)Db::valor("SELECT COUNT(*) FROM eventos_autenticacao WHERE ip = :ip AND tipo IN ('login','mfa') AND resultado = 'falha' AND criado_em > UTC_TIMESTAMP() - INTERVAL 15 MINUTE", ['ip' => $ip]);
  if ($n >= 8 && !Db::valor("SELECT 1 FROM eventos_autenticacao WHERE ip = :ip AND tipo = 'suspeita' AND criado_em > UTC_TIMESTAMP() - INTERVAL 15 MINUTE", ['ip' => $ip])) {
    eventoAuth('suspeita', 'bloqueado', null, null, null, "$n falhas de login em 15 minutos deste endereço", true);
  }
}

// ===================================================================== SESSÕES
function minutosSessao(string $papel, string $cid): int {
  return $papel === 'admin' ? max(15, (int)configSeguranca($cid)['sessao_admin_min']) : 720;
}
/** Registra a sessão atual (PHP) na tabela de sessões. O identificador nunca é guardado em claro. */
function registrarSessao(string $uid, string $cid, string $papel): string {
  $id = uuid();
  $ua = userAgentAtual();
  $min = minutosSessao($papel, $cid);
  Db::exec('INSERT INTO sessoes_usuario (id, usuario_id, confeitaria_id, sid_hash, ip, user_agent, dispositivo, expira_em)
            VALUES (:id, :u, :c, :h, :ip, :ua, :d, UTC_TIMESTAMP() + INTERVAL :m MINUTE)',
    ['id' => $id, 'u' => $uid, 'c' => $cid, 'h' => hash('sha256', session_id()), 'ip' => mb_substr(ip(), 0, 45), 'ua' => $ua, 'd' => tipoDispositivo($ua), 'm' => $min]);
  return $id;
}
function revogarSessoes(string $uid, string $motivo, ?string $exceto = null, ?string $por = null): int {
  return Db::exec('UPDATE sessoes_usuario SET revogada_em = UTC_TIMESTAMP(), motivo = :m, revogada_por = :p
                    WHERE usuario_id = :u AND revogada_em IS NULL AND (:x IS NULL OR id <> :x2)',
    ['m' => $motivo, 'p' => $por, 'u' => $uid, 'x' => $exceto, 'x2' => $exceto]);
}

// ===================================================================== E-MAIL
/** Envia e-mail simples pelo mail() do PHP (Hostinger) quando 'email_remetente' está em config.php. Nunca envia senhas. */
function enviarEmailSistema(string $para, string $assunto, string $texto): bool {
  $de = (string)(config()['email_remetente'] ?? '');
  if ($de === '' || !filter_var($de, FILTER_VALIDATE_EMAIL) || !filter_var($para, FILTER_VALIDATE_EMAIL)) return false;
  if (preg_match('/[\r\n]/', $para . $assunto)) return false; // evita injeção de cabeçalhos
  $cab = "From: Souza Gourmet <$de>\r\nContent-Type: text/plain; charset=UTF-8\r\nX-Mailer: SouzaGourmet";
  return @mail($para, '=?UTF-8?B?' . base64_encode($assunto) . '?=', $texto, $cab);
}

// ===================================================================== REAUTENTICAÇÃO (operações críticas)
/** Exige a senha atual (e o código MFA, se ativo) do administrador logado. */
function reautenticar(array $corpo): void {
  limitar('reauth:' . (Ctx::$uid ?? ip()));
  $u = Db::um('SELECT id, senha_hash, mfa_ativo, mfa_segredo, mfa_codigos_reserva, mfa_ultimo_passo FROM usuarios WHERE id = @uid');
  if (!$u || !password_verify((string)($corpo['senha_atual'] ?? ''), (string)$u['senha_hash'])) {
    eventoAuth('reautenticacao', 'falha', Ctx::$uid, Ctx::$cid, null, 'senha incorreta em operação crítica');
    erro(403, 'Confirme sua senha para continuar.', ['reautenticar' => true]);
  }
  if ($u['mfa_ativo'] && !mfaVerificar($u, (string)($corpo['codigo_mfa'] ?? ''))) {
    eventoAuth('reautenticacao', 'falha', Ctx::$uid, Ctx::$cid, null, 'código MFA incorreto em operação crítica');
    erro(403, 'Informe o código de verificação (MFA).', ['reautenticar' => true, 'mfa_necessario' => true]);
  }
  Db::exec('DELETE FROM tentativas_acesso WHERE chave = :c', ['c' => substr('reauth:' . Ctx::$uid, 0, 255)]);
}

// ===================================================================== CHAVES DE API
const ESCOPOS_API = ['status:ler' => 'Consultar o estado do sistema', 'produtos:ler' => 'Listar produtos publicados'];
function gerarChaveApi(string $ambiente): array {
  $id = bin2hex(random_bytes(4));
  $segredo = bin2hex(random_bytes(20));
  $prefixo = 'sgk_' . ($ambiente === 'producao' ? 'p' : 'd') . '_' . $id;
  return ['prefixo' => $prefixo, 'segredo_hash' => hash('sha256', $segredo), 'chave_completa' => $prefixo . '_' . $segredo];
}
/** Valida a chave do cabeçalho X-API-Key e o escopo. Devolve a linha da chave ou encerra com 401/403/429. */
function autenticarChaveApi(string $escopo): array {
  $bruto = trim((string)($_SERVER['HTTP_X_API_KEY'] ?? ''));
  if (!preg_match('/^(sgk_[pd]_[0-9a-f]{8})_([0-9a-f]{40})$/', $bruto, $m)) {
    eventoAuth('api_chave', 'falha', null, null, null, 'chave ausente ou em formato inválido', false);
    erro(401, 'Chave de API ausente ou inválida.');
  }
  $k = Db::um('SELECT * FROM chaves_api WHERE prefixo = :p', ['p' => $m[1]]);
  if (!$k || !hash_equals((string)$k['segredo_hash'], hash('sha256', $m[2]))) {
    eventoAuth('api_chave', 'falha', null, null, null, 'chave desconhecida ou incorreta (' . $m[1] . ')', true);
    erro(401, 'Chave de API ausente ou inválida.');
  }
  $negar = function (int $status, string $msg) use ($k): never {
    Db::confirmar();
    Db::exec('INSERT INTO chaves_api_uso (chave_id, rota, metodo, status, ip) VALUES (:k, :r, :m, :s, :ip)',
      ['k' => $k['id'], 'r' => mb_substr(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '', 0, 80), 'm' => $_SERVER['REQUEST_METHOD'] ?? 'GET', 's' => $status, 'ip' => ip()]);
    Db::iniciar();
    erro($status, $msg);
  };
  if ($k['revogada_em'] !== null) $negar(401, 'Chave de API revogada.');
  if ($k['expira_em'] !== null && strtotime((string)$k['expira_em']) < time()) $negar(401, 'Chave de API expirada.');
  if (producao() && $k['ambiente'] !== 'producao') $negar(401, 'Chave de desenvolvimento não é aceita em produção.');
  if (!in_array($escopo, json_decode((string)$k['escopos'], true) ?: [], true)) $negar(403, 'Esta chave não tem permissão para este recurso.');
  $usos = (int)Db::valor('SELECT COUNT(*) FROM chaves_api_uso WHERE chave_id = :k AND criado_em > UTC_TIMESTAMP() - INTERVAL 1 HOUR', ['k' => $k['id']]);
  if ($usos >= (int)$k['limite_por_hora']) $negar(429, 'Limite de requisições da chave excedido. Tente novamente mais tarde.');
  Db::exec('INSERT INTO chaves_api_uso (chave_id, rota, metodo, status, ip) VALUES (:k, :r, :m, 200, :ip)',
    ['k' => $k['id'], 'r' => mb_substr(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '', 0, 80), 'm' => $_SERVER['REQUEST_METHOD'] ?? 'GET', 'ip' => ip()]);
  Db::exec('UPDATE chaves_api SET ultimo_uso = UTC_TIMESTAMP() WHERE id = :k', ['k' => $k['id']]);
  return $k;
}

// ===================================================================== RETENÇÃO
/** Remove registros antigos conforme a política (chamado pelo agendador). Dados de auditoria administrativa não são tocados. */
function aplicarRetencaoSeguranca(): void {
  foreach (Db::todos('SELECT id FROM confeitarias') as $c) {
    $dias = max(30, (int)configSeguranca($c['id'])['retencao_dias']);
    Db::exec('DELETE FROM eventos_autenticacao WHERE confeitaria_id = :c AND criado_em < UTC_TIMESTAMP() - INTERVAL :d DAY', ['c' => $c['id'], 'd' => $dias]);
  }
  Db::exec('DELETE FROM eventos_autenticacao WHERE confeitaria_id IS NULL AND criado_em < UTC_TIMESTAMP() - INTERVAL 180 DAY');
  Db::exec('DELETE FROM sessoes_usuario WHERE (revogada_em IS NOT NULL AND revogada_em < UTC_TIMESTAMP() - INTERVAL 30 DAY) OR expira_em < UTC_TIMESTAMP() - INTERVAL 30 DAY');
  Db::exec('DELETE FROM chaves_api_uso WHERE criado_em < UTC_TIMESTAMP() - INTERVAL 90 DAY');
  Db::exec('DELETE FROM tokens_recuperacao WHERE expira_em < UTC_TIMESTAMP() - INTERVAL 7 DAY');
  Db::exec('DELETE FROM tentativas_acesso WHERE ate < UTC_TIMESTAMP() - INTERVAL 1 DAY');
}
