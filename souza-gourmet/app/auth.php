<?php
/** Autenticação (sessão PHP em cookie httpOnly), recuperação de acesso, perfil e gestão de usuários. */
declare(strict_types=1);


function validarSenha(mixed $s, string $campo = 'senha'): string {
  $s = is_string($s) ? $s : '';
  $e = [];
  if (strlen($s) < 8) $e[] = "$campo: a senha deve ter pelo menos 8 caracteres";
  elseif (strlen($s) > 128) $e[] = "$campo: senha muito longa";
  if (!preg_match('/[A-Za-z]/', $s)) $e[] = "$campo: a senha deve conter letras";
  if (!preg_match('/\d/', $s)) $e[] = "$campo: a senha deve conter números";
  if ($e) erro(400, 'Dados inválidos. ' . implode('; ', $e), $e);
  return $s;
}

function iniciarSessao(): void {
  if (session_status() === PHP_SESSION_ACTIVE) return;
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
  session_name('vdc_sessao');
  ini_set('session.gc_maxlifetime', '43200');
  ini_set('session.use_strict_mode', '1');
  session_set_cookie_params(['lifetime' => 43200, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => $https]);
  session_start();
}

/** Valida a sessão e confere no banco se o usuário continua ativo e com o mesmo perfil. */
function autenticar(): void {
  iniciarSessao();
  $uid = $_SESSION['uid'] ?? null;
  if (!$uid) erro(401, 'Faça login para continuar.');
  if (($_SESSION['expira'] ?? 0) < time()) { $_SESSION = []; erro(401, 'Sessão expirada. Faça login novamente.'); }
  $u = Db::um('SELECT id, nome, email, papel, ativo, confeitaria_id, cliente_id, telefone, mfa_ativo FROM usuarios WHERE id = :id', ['id' => $uid]);
  if (!$u || !$u['ativo'] || $u['confeitaria_id'] !== ($_SESSION['cid'] ?? null)) { $_SESSION = []; erro(401, 'Usuário inativo ou removido.'); }
  Ctx::definir($u['confeitaria_id'], $u['id'], $u['papel']);
  Ctx::$sessaoId = conferirSessaoRegistrada($u);
  if ($u['papel'] === 'admin') restringirAdministrador($u);
  Ctx::$usuario = ['id' => $u['id'], 'nome' => $u['nome'], 'email' => $u['email'], 'papel' => $u['papel'], 'cliente_id' => $u['cliente_id'], 'telefone' => $u['telefone']];
  session_write_close(); // libera o arquivo de sessão para requisições paralelas
}

/** Cria a sessão (cookie httpOnly) e a registra na tabela de sessões. Administradores têm validade reduzida (configurável). */
function emitirSessao(array $u): string {
  iniciarSessao();
  session_regenerate_id(true);
  $papel = $u['papel'] ?? (string)Db::valor('SELECT papel FROM usuarios WHERE id = :id', ['id' => $u['id']]);
  $_SESSION = ['uid' => $u['id'], 'cid' => $u['confeitaria_id'], 'expira' => time() + minutosSessao($papel, $u['confeitaria_id']) * 60];
  $reg = registrarSessao($u['id'], $u['confeitaria_id'], $papel);
  session_write_close();
  return $reg;
}

/** Sessões anteriores à Central de Segurança são registradas na primeira requisição; sessões revogadas deixam de valer na hora. */
function conferirSessaoRegistrada(array $u): string {
  $r = Db::um('SELECT id, revogada_em, ultima_atividade FROM sessoes_usuario WHERE sid_hash = :h', ['h' => hash('sha256', session_id())]);
  if (!$r) return registrarSessao($u['id'], $u['confeitaria_id'], $u['papel']);
  if ($r['revogada_em'] !== null) { $_SESSION = []; erro(401, 'Sessão encerrada. Faça login novamente.'); }
  if (strtotime((string)$r['ultima_atividade']) < time() - 60) Db::exec('UPDATE sessoes_usuario SET ultima_atividade = UTC_TIMESTAMP() WHERE id = :id', ['id' => $r['id']]);
  return $r['id'];
}

/** Regras extras do administrador: lista de IPs autorizados e MFA obrigatório (ambos opcionais, definidos na Central de Segurança). */
function restringirAdministrador(array $u): void {
  $cfg = configSeguranca($u['confeitaria_id']);
  if ($cfg['ip_restrito'] === '1' && !ipAutorizado($u['confeitaria_id'], ip())) {
    eventoAuth('ip_negado', 'bloqueado', $u['id'], $u['confeitaria_id'], null, 'acesso administrativo fora da lista de IPs autorizados', true, Ctx::$sessaoId);
    erro(403, 'O acesso administrativo não é permitido a partir deste endereço.');
  }
  $caminho = (string)($GLOBALS['caminho'] ?? '');
  if ($cfg['exigir_mfa_admin'] === '1' && !$u['mfa_ativo'] && !preg_match('#^/(conta|auth)(/|$)#', $caminho)) {
    erro(403, 'A verificação em duas etapas (MFA) é obrigatória para administradores. Ative-a em Minha conta.', ['mfa_obrigatorio' => true]);
  }
}

/** Limite de tentativas por chave (5 em 15 minutos). Gravado fora da transação da requisição. */
function limitar(string $chave): void {
  $chave = substr($chave, 0, 255);
  $t = Db::um('SELECT n, ate FROM tentativas_acesso WHERE chave = :c', ['c' => $chave]);
  $agora = agoraUTC();
  if ($t && $t['ate'] > str_replace(' ', 'T', $agora) . 'Z' && $t['n'] >= 5) erro(429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.');
  Db::confirmar();
  if (!$t || $t['ate'] <= str_replace(' ', 'T', $agora) . 'Z') {
    Db::exec('REPLACE INTO tentativas_acesso (chave, n, ate) VALUES (:c, 1, UTC_TIMESTAMP() + INTERVAL 15 MINUTE)', ['c' => $chave]);
  } else {
    Db::exec('UPDATE tentativas_acesso SET n = n + 1 WHERE chave = :c', ['c' => $chave]);
  }
  Db::iniciar();
}
/** Endereço público da interface (config 'app_url' ou deduzido da requisição: http://host/pasta). */
function urlAplicacao(): string {
  $cfg = rtrim((string)(config()['app_url'] ?? ''), '/');
  if ($cfg !== '') return $cfg;
  $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
  $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
  if (!preg_match('/^[A-Za-z0-9.\-]+(:\d+)?$/', $host)) $host = 'localhost'; // evita cabeçalho Host malicioso no link
  $pasta = function_exists('baseApi') ? rtrim(dirname(baseApi()), '/\\') : '';
  return ($https ? 'https' : 'http') . '://' . $host . $pasta;
}
function ip(): string { return ipCliente(); }
/** Requisição feita no próprio computador do servidor (não confia em cabeçalhos de proxy). */
function acessoLocal(): bool {
  if (!in_array(ip(), ['127.0.0.1', '::1'], true)) return false;
  // Atrás de um proxy na mesma máquina, todos parecem vir de 127.0.0.1: exige também o endereço local no navegador
  $host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
  return in_array($host, ['localhost', '127.0.0.1', '[::1]'], true);
}

// ------------------------------------------------------------------ rotas públicas
Rotas::publica('GET', '/saude', fn() => ['ok' => true]);
/** Versão do programa em execução (a mesma em todas as instâncias) e extensões carregadas. */
Rotas::publica('GET', '/versao', function () {
  $v = json_decode((string)@file_get_contents(RAIZ_APP . '/versao.json'), true) ?: [];
  return ['versao' => $v['versao'] ?? null, 'extensoes' => array_map(fn($e) => ['nome' => $e['nome'], 'versao' => $e['versao']], extensoesCarregadas())];
});

/**
 * Cadastro de administrador (nova confeitaria) NÃO é público.
 * Só é liberado: (1) na primeira instalação, enquanto não existe nenhuma confeitaria; ou
 * (2) se o dono do servidor ativar 'permitir_novas_confeitarias' => true em app/config.php
 * (ou a variável de ambiente VDC_PERMITIR_NOVAS_CONFEITARIAS=1). Demais administradores: app/administrador.php (terminal).
 */
function cadastroAdministradorLiberado(): bool {
  if ((config()['permitir_novas_confeitarias'] ?? false) === true || getenv('VDC_PERMITIR_NOVAS_CONFEITARIAS') === '1') return true;
  // Servidor público (Docker): a primeira conta de administrador é criada só pelo terminal (scripts/criar-admin.sh),
  // para que nenhum visitante consiga se cadastrar como administrador antes do dono do sistema.
  if (getenv('VDC_CADASTRO_INICIAL_WEB') === '0') return false;
  return !Db::valor('SELECT 1 FROM confeitarias LIMIT 1');
}
/** A confeitaria que recebe o cadastro público de clientes: a informada pelo endereço da loja, ou a única da instalação. */
function confeitariaDoCadastro(?string $slug): ?array {
  if ($slug !== null && $slug !== '') {
    if (!preg_match('/^[a-z0-9-]{1,80}$/', $slug)) return null;
    return Db::um('SELECT id, nome, slug FROM confeitarias WHERE slug = :s', ['s' => $slug]);
  }
  $l = Db::todos('SELECT id, nome, slug FROM confeitarias ORDER BY created_at LIMIT 2');
  return count($l) === 1 ? $l[0] : null;
}
Rotas::publica('GET', '/auth/cadastro', function () {
  $c = confeitariaDoCadastro(Req::q('loja'));
  return ['cadastro_administrador' => cadastroAdministradorLiberado(), 'loja' => $c ? ['slug' => $c['slug'], 'nome' => $c['nome']] : null];
});
/** Cadastro público: SEMPRE cria conta de CLIENTE. Qualquer campo de perfil enviado é ignorado. */
Rotas::publica('POST', '/auth/cadastro-cliente', function () {
  $c = confeitariaDoCadastro(is_string(Req::$corpo['loja'] ?? null) ? Req::$corpo['loja'] : null);
  if (!$c) erro(404, 'Abra o link da loja enviado pela confeitaria para criar sua conta.');
  return criarContaCliente($c['id'], Req::$corpo);
});

Rotas::publica('POST', '/auth/registrar', function () {
  if (!cadastroAdministradorLiberado()) erro(403, 'O cadastro público cria apenas contas de cliente. Contas de funcionário são criadas pelo administrador.');
  $c = Req::$corpo;
  $d = validar([
    'nome' => T(120, 2, 'informe seu nome'),
    'email' => ['email'],
    'confeitaria' => T(120, 2, 'informe o nome da confeitaria') + ['padrao' => 'Souza Gourmet'],
  ], $c);
  $d['senha'] = validarSenha($c['senha'] ?? null);
  if (($c['aceite_termos'] ?? null) !== true) erro(400, 'Dados inválidos. aceite_termos: é necessário aceitar a política de privacidade');
  limitar('reg:' . ip());
  if (Db::valor('SELECT 1 FROM usuarios WHERE email = :e', ['e' => $d['email']])) erro(409, 'Já existe uma conta com este e-mail.');
  $cid = uuid();
  Db::exec('INSERT INTO confeitarias (id, nome, slug) VALUES (:id, :n, :s)', ['id' => $cid, 'n' => $d['confeitaria'], 's' => gerarSlug($d['confeitaria']) . '-' . substr($cid, 0, 6)]);
  $uid = uuid();
  Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, preferencias) VALUES (:id, :c, :n, :e, :h, 'admin', '{}')",
    ['id' => $uid, 'c' => $cid, 'n' => $d['nome'], 'e' => $d['email'], 'h' => password_hash($d['senha'], PASSWORD_BCRYPT, ['cost' => 12])]);
  Ctx::definir($cid, $uid, 'admin');
  semearConfeitaria();
  emitirSessao(['id' => $uid, 'confeitaria_id' => $cid]);
  criado();
  return ['usuario' => ['id' => $uid, 'nome' => $d['nome'], 'email' => $d['email'], 'papel' => 'admin']];
});

Rotas::publica('POST', '/auth/login', function () {
  $d = validar(['email' => ['email'], 'senha' => T(128, 1, 'informe a senha')], Req::$corpo);
  $codigoMfa = is_string(Req::$corpo['codigo_mfa'] ?? null) ? Req::$corpo['codigo_mfa'] : '';
  try { limitar('login:' . ip() . ':' . $d['email']); }
  catch (HttpErro $e) { eventoAuth('login', 'bloqueado', null, null, $d['email'], 'excesso de tentativas', true); throw $e; }
  $u = Db::um('SELECT * FROM usuarios WHERE email = :e', ['e' => $d['email']]);
  static $ficticio = null;
  $ok = $u ? password_verify($d['senha'], $u['senha_hash'])
           : password_verify($d['senha'], $ficticio ??= password_hash('senha-ficticia-1', PASSWORD_BCRYPT, ['cost' => 12]));
  if (!$u || !$ok || !empty($u['removido_em'])) {
    eventoAuth('login', 'falha', $u['id'] ?? null, $u['confeitaria_id'] ?? null, $d['email'], 'credenciais incorretas');
    avaliarSuspeitaFalhas();
    erro(401, 'E-mail ou senha incorretos.');
  }
  if (!$u['ativo']) { eventoAuth('login', 'falha', $u['id'], $u['confeitaria_id'], $d['email'], 'conta desativada'); erro(403, 'Este usuário está desativado. Fale com o administrador responsável.'); }
  // Restrição por IP (somente administradores) antes de emitir a sessão
  if ($u['papel'] === 'admin' && configSeguranca($u['confeitaria_id'])['ip_restrito'] === '1' && !ipAutorizado($u['confeitaria_id'], ip())) {
    eventoAuth('ip_negado', 'bloqueado', $u['id'], $u['confeitaria_id'], null, 'login administrativo fora da lista de IPs autorizados', true);
    erro(403, 'O acesso administrativo não é permitido a partir deste endereço.');
  }
  // Segundo fator
  if ($u['mfa_ativo']) {
    if ($codigoMfa === '') { eventoAuth('mfa', 'pendente', $u['id'], $u['confeitaria_id'], null, 'código solicitado'); erro(401, 'Informe o código de verificação do aplicativo autenticador.', ['mfa_necessario' => true]); }
    if (!mfaVerificar($u, $codigoMfa)) {
      eventoAuth('mfa', 'falha', $u['id'], $u['confeitaria_id'], null, 'código MFA incorreto');
      avaliarSuspeitaFalhas();
      erro(401, 'Código de verificação incorreto.', ['mfa_necessario' => true]);
    }
  }
  // IP nunca visto para esta conta (com histórico anterior) é sinalizado como suspeito, sem bloquear
  $novoIp = $u['papel'] === 'admin'
    && Db::valor("SELECT 1 FROM eventos_autenticacao WHERE usuario_id = :u AND tipo = 'login' AND resultado = 'ok' LIMIT 1", ['u' => $u['id']])
    && !Db::valor("SELECT 1 FROM eventos_autenticacao WHERE usuario_id = :u AND tipo = 'login' AND resultado = 'ok' AND ip = :ip LIMIT 1", ['u' => $u['id'], 'ip' => ip()]);
  Db::exec('DELETE FROM tentativas_acesso WHERE chave = :c', ['c' => substr('login:' . ip() . ':' . $d['email'], 0, 255)]);
  Db::exec('UPDATE usuarios SET ultimo_acesso = UTC_TIMESTAMP() WHERE id = :id', ['id' => $u['id']]);
  $sessao = emitirSessao($u);
  eventoAuth('login', 'ok', $u['id'], $u['confeitaria_id'], null, $novoIp ? 'primeiro acesso deste administrador a partir deste IP' : null, $novoIp, $sessao);
  return ['usuario' => ['id' => $u['id'], 'nome' => $u['nome'], 'email' => $u['email'], 'papel' => $u['papel']]];
});

Rotas::publica('POST', '/auth/logout', function () {
  iniciarSessao();
  if (!empty($_SESSION['uid'])) {
    $reg = Db::um('SELECT id, usuario_id, confeitaria_id FROM sessoes_usuario WHERE sid_hash = :h', ['h' => hash('sha256', session_id())]);
    if ($reg) {
      Db::exec("UPDATE sessoes_usuario SET revogada_em = UTC_TIMESTAMP(), motivo = 'logout' WHERE id = :id AND revogada_em IS NULL", ['id' => $reg['id']]);
      eventoAuth('logout', 'ok', $reg['usuario_id'], $reg['confeitaria_id'], null, null, false, $reg['id']);
    }
  }
  $_SESSION = [];
  $p = session_get_cookie_params();
  setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'httponly' => true, 'samesite' => 'Lax', 'secure' => $p['secure']]);
  session_destroy();
  return ['ok' => true];
});

/**
 * Recuperação de acesso: link de uso único válido por 1 hora.
 * Sem serviço de e-mail configurado, o link é registrado no log de erros do PHP (e devolvido fora de produção).
 */
Rotas::publica('POST', '/auth/recuperar', function () {
  $d = validar(['email' => ['email']], Req::$corpo);
  limitar('rec:' . ip());
  $u = Db::um('SELECT id FROM usuarios WHERE email = :e AND ativo = 1', ['e' => $d['email']]);
  $link = null;
  if ($u) {
    $token = bin2hex(random_bytes(32));
    Db::exec('UPDATE tokens_recuperacao SET usado = 1 WHERE usuario_id = :u AND usado = 0', ['u' => $u['id']]);
    Db::exec('INSERT INTO tokens_recuperacao (id, usuario_id, token_hash, expira_em) VALUES (:id, :u, :h, UTC_TIMESTAMP() + INTERVAL 1 HOUR)',
      ['id' => uuid(), 'u' => $u['id'], 'h' => hash('sha256', $token)]);
    $link = urlAplicacao() . '/redefinir-senha?token=' . $token;
    $enviado = enviarEmailSistema($d['email'], 'Recuperação de acesso — Souza Gourmet',
      "Recebemos um pedido para redefinir a senha da sua conta.\n\nUse este link (vale por 1 hora e só pode ser usado uma vez):\n$link\n\nSe não foi você, ignore esta mensagem: sua senha continua a mesma.");
    // Sem e-mail configurado (config.php: email_remetente), o link fica apenas no log de erros do servidor
    if (!$enviado) error_log("[recuperação de acesso] {$d['email']}: $link");
    eventoAuth('recuperacao', 'ok', $u['id'], Db::valor('SELECT confeitaria_id FROM usuarios WHERE id = :i', ['i' => $u['id']]), null, $enviado ? 'link enviado por e-mail' : 'solicitada (e-mail não configurado)');
  } else {
    eventoAuth('recuperacao', 'falha', null, null, $d['email'], 'e-mail não cadastrado ou conta inativa');
  }
  $r = ['mensagem' => 'Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.'];
  // Sem serviço de e-mail, o link só é mostrado a quem está no próprio computador do servidor (XAMPP local).
  // Nunca para quem acessa pela rede: senão qualquer pessoa redefiniria a senha de qualquer conta.
  if (!producao() && $link && acessoLocal()) $r['link_desenvolvimento'] = $link;
  return $r;
});

Rotas::publica('POST', '/auth/redefinir', function () {
  $c = Req::$corpo;
  $token = is_string($c['token'] ?? null) ? $c['token'] : '';
  if (strlen($token) !== 64) erro(400, 'Dados inválidos. token: link inválido');
  $senha = validarSenha($c['senha'] ?? null);
  $t = Db::um('SELECT * FROM tokens_recuperacao WHERE token_hash = :h AND usado = 0 AND expira_em > UTC_TIMESTAMP()', ['h' => hash('sha256', $token)]);
  if (!$t) erro(400, 'Link inválido ou expirado. Solicite uma nova recuperação.');
  Db::exec('UPDATE usuarios SET senha_hash = :h, senha_alterada_em = UTC_TIMESTAMP() WHERE id = :id', ['id' => $t['usuario_id'], 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12])]);
  Db::exec('UPDATE tokens_recuperacao SET usado = 1 WHERE usuario_id = :u', ['u' => $t['usuario_id']]);
  $revogadas = revogarSessoes($t['usuario_id'], 'senha_redefinida');
  eventoAuth('recuperacao_concluida', 'ok', $t['usuario_id'], Db::valor('SELECT confeitaria_id FROM usuarios WHERE id = :i', ['i' => $t['usuario_id']]), null, "senha redefinida; $revogadas sessão(ões) encerrada(s)");
  return ['ok' => true];
});

// ------------------------------------------------------------------ conta (autenticadas)
Rotas::get('/conta/me', function () {
  $c = Db::um('SELECT id, nome, slug, cor_primaria, logo_url, onboarding_concluido, onboarding_etapa, aparencia_padrao FROM confeitarias WHERE id = @cid');
  $pref = Db::valor('SELECT preferencias FROM usuarios WHERE id = @uid');
  $r = ['usuario' => Ctx::$usuario + ['preferencias' => $pref ?: new stdClass()], 'confeitaria' => $c];
  if (Ctx::$papel === 'operador') $r['permissoes'] = permissoesFuncionario();
  if (Ctx::$papel === 'admin') $r['administrador_principal'] = administradorPrincipal();
  return $r;
});

Rotas::put('/conta/perfil', function () {
  $c = Req::$corpo;
  $d = validar(['nome' => T(120, 2)], $c);
  $pref = $c['preferencias'] ?? null;
  if ($pref !== null && !is_array($pref)) erro(400, 'Dados inválidos. preferencias: formato inválido');
  Db::exec('UPDATE usuarios SET nome = :n, preferencias = COALESCE(:p, preferencias) WHERE id = @uid',
    ['n' => $d['nome'], 'p' => $pref === null ? null : json_encode((object)$pref, JSON_UNESCAPED_UNICODE)]);
  return ['ok' => true];
});

Rotas::put('/conta/senha', function () {
  $c = Req::$corpo;
  validar(['senha_atual' => T(128, 1, 'informe a senha atual')], $c);
  $nova = validarSenha($c['nova_senha'] ?? null, 'nova_senha');
  $h = Db::valor('SELECT senha_hash FROM usuarios WHERE id = @uid');
  if (!password_verify((string)$c['senha_atual'], (string)$h)) erro(400, 'Senha atual incorreta.');
  Db::exec('UPDATE usuarios SET senha_hash = :h, senha_alterada_em = UTC_TIMESTAMP() WHERE id = @uid', ['h' => password_hash($nova, PASSWORD_BCRYPT, ['cost' => 12])]);
  revogarSessoes(Ctx::$uid, 'senha_alterada', Ctx::$sessaoId); // as demais sessões desta conta são encerradas
  eventoAuth('senha_alterada', 'ok', Ctx::$uid, Ctx::$cid, null, 'senha alterada pelo próprio usuário', false, Ctx::$sessaoId);
  return ['ok' => true];
});

/** LGPD: exportação dos dados do próprio usuário. */
Rotas::get('/conta/meus-dados', fn() => [
  'usuario' => Db::um('SELECT id, nome, email, papel, preferencias, created_at, ultimo_acesso FROM usuarios WHERE id = @uid'),
  'progresso_escola' => Db::todos('SELECT aula_id, concluida, anotacoes, concluida_em FROM progresso_aulas WHERE usuario_id = @uid'),
]);

// ------------------------------------------------------------------ usuários (somente administrador)
Rotas::get('/usuarios', function () {
  exigirPapel('admin');
  // Contas de clientes da loja são geridas em Equipe e clientes
  return Db::todos("SELECT id, nome, email, papel, ativo, ultimo_acesso, created_at FROM usuarios WHERE confeitaria_id = @cid AND papel <> 'cliente' AND removido_em IS NULL ORDER BY nome");
});

/** Perfis que o administrador pode atribuir pela interface. 'admin' nunca: só pelo procedimento do sistema (app/administrador.php). */
const PAPEIS = ['operador', 'visualizador'];
Rotas::post('/usuarios', function () {
  exigirPapel('admin');
  $c = Req::$corpo;
  $d = validar(['nome' => T(120, 2), 'email' => ['email'], 'papel' => ['enum', 'valores' => PAPEIS]], $c);
  $senha = validarSenha($c['senha'] ?? null);
  if (Db::valor('SELECT 1 FROM usuarios WHERE email = :e', ['e' => $d['email']])) erro(409, 'Já existe um usuário com este e-mail.');
  $id = uuid();
  Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, preferencias) VALUES (:id, @cid, :n, :e, :h, :p, '{}')",
    ['id' => $id, 'n' => $d['nome'], 'e' => $d['email'], 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12]), 'p' => $d['papel']]);
  criado();
  return ['id' => $id];
});

Rotas::put('/usuarios/{id}', function ($p) {
  exigirPapel('admin');
  $papelAtual = Db::valor('SELECT papel FROM usuarios WHERE id = :id AND confeitaria_id = @cid AND removido_em IS NULL', ['id' => $p['id']]);
  if ($papelAtual === null) erro(404, 'Usuário não encontrado.');
  // Administradores (inclusive o próprio) não são alterados pela interface: só nome.
  if ($papelAtual === 'admin') {
    $d = validar(['nome' => T(120, 2)], Req::$corpo);
    if ((Req::$corpo['papel'] ?? 'admin') !== 'admin' || (Req::$corpo['ativo'] ?? true) !== true) erro(403, 'Perfil e situação de administradores só podem ser alterados pelo procedimento do sistema.');
    Db::exec('UPDATE usuarios SET nome = :n WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id'], 'n' => $d['nome']]);
    return ['ok' => true];
  }
  if ((Req::$corpo['papel'] ?? null) === 'admin') erro(403, 'Ninguém pode ser promovido a administrador pela interface.');
  $d = validar(['nome' => T(120, 2), 'papel' => ['enum', 'valores' => PAPEIS], 'ativo' => ['bool']], Req::$corpo);
  if ($papelAtual === 'cliente') erro(400, 'Para transformar um cliente em funcionário use Equipe e clientes → Converter (o histórico é mantido).');
  if ($papelAtual !== $d['papel']) auditar('alterar_perfil', 'usuarios', $p['id'], null, ['de' => $papelAtual, 'para' => $d['papel']]);
  Db::exec('UPDATE usuarios SET nome = :n, papel = :p, ativo = :a WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id'], 'n' => $d['nome'], 'p' => $d['papel'], 'a' => $d['ativo']]);
  if (!$d['ativo'] || $papelAtual !== $d['papel']) revogarSessoes($p['id'], $d['ativo'] ? 'perfil_alterado' : 'conta_desativada', null, Ctx::$uid);
  return ['ok' => true];
});

Rotas::del('/usuarios/{id}', function ($p) {
  exigirPapel('admin');
  removerUsuarioEquipe($p['id']);
  return ['ok' => true];
});

/**
 * Remove a conta de um funcionário (somente administrador). A conta perde o acesso na hora: a sessão é conferida
 * no banco a cada requisição (autenticar), e e-mail/senha são invalidados. Ponto, vendas e auditoria ficam no histórico.
 */
function removerUsuarioEquipe(string $id): void {
  exigirPapel('admin');
  if ($id === Ctx::$uid) erro(400, 'Você não pode remover a própria conta.');
  $u = Db::um('SELECT id, nome, papel, removido_em FROM usuarios WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]);
  if (!$u || $u['removido_em']) erro(404, 'Usuário não encontrado.');
  if ($u['papel'] === 'admin') erro(403, 'Administradores só podem ser removidos pelo procedimento do sistema.');
  if ($u['papel'] === 'cliente') erro(400, 'Esta conta é de cliente. Use “Remover cliente”.');
  Db::exec("UPDATE usuarios SET ativo = 0, removido_em = UTC_TIMESTAMP(), email = :e, senha_hash = :h WHERE id = :id AND confeitaria_id = @cid",
    ['id' => $id, 'e' => 'removido-' . $id . '@removido.invalid', 'h' => password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT)]);
  Db::exec('DELETE FROM tokens_recuperacao WHERE usuario_id = :u', ['u' => $id]);
  revogarSessoes($id, 'conta_removida', null, Ctx::$uid);
  auditar('remover_funcionario', 'usuarios', $id, null, ['nome' => $u['nome'], 'papel' => $u['papel']]);
}

/** Administrador principal: o primeiro administrador ativo da primeira confeitaria cadastrada (responde pela instalação: backups). */
function administradorPrincipal(): bool {
  $id = Db::valor("SELECT u.id FROM usuarios u JOIN confeitarias c ON c.id = u.confeitaria_id
                    WHERE u.papel = 'admin' AND u.ativo = 1 ORDER BY c.created_at, c.id, u.created_at, u.id LIMIT 1");
  return $id !== null && $id === Ctx::$uid;
}

/**
 * Autorização do administrador no balcão (desconto acima do limite, venda sem estoque, cancelamento):
 * o administrador digita e-mail e senha no aparelho do funcionário. Devolve o id do administrador.
 */
function autorizacaoAdministrador(mixed $aut): ?string {
  if (Ctx::$papel === 'admin') return Ctx::$uid;
  if (!is_array($aut) || empty($aut['email']) || empty($aut['senha'])) return null;
  $email = mb_strtolower(trim((string)$aut['email']));
  $chave = substr('autz:' . ip() . ':' . $email, 0, 255);
  if ((int)Db::valor('SELECT n FROM tentativas_acesso WHERE chave = :c AND ate > UTC_TIMESTAMP()', ['c' => $chave]) >= 5) erro(429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.');
  $u = Db::um("SELECT id, senha_hash FROM usuarios WHERE email = :e AND confeitaria_id = @cid AND papel = 'admin' AND ativo = 1", ['e' => $email]);
  if (!$u || !password_verify((string)$aut['senha'], (string)$u['senha_hash'])) {
    limitar($chave); // só as falhas contam para o bloqueio
    erro(403, 'Autorização do administrador inválida.');
  }
  return $u['id'];
}
