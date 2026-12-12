<?php
/**
 * Central de Segurança — Souza Gourmet.
 * Rotas /central-seguranca/* (somente administradores), /conta/mfa/* (cada usuário) e /v1/* (chaves de API).
 * Operações críticas exigem a senha atual (e o código MFA, se ativo) e ficam registradas na auditoria.
 * Nenhuma resposta contém senhas, hashes, tokens de recuperação ou chaves secretas completas (a chave de API
 * completa aparece uma única vez, no momento da criação ou da rotação).
 */
declare(strict_types=1);

/** Filtro dos eventos visíveis: os da confeitaria; o administrador principal também vê tentativas contra contas inexistentes. */
function filtroEventos(): string {
  return administradorPrincipal() ? '(e.confeitaria_id = @cid OR e.confeitaria_id IS NULL)' : 'e.confeitaria_id = @cid';
}

// ===================================================================== RESUMO, ALERTAS E ESTADO DO BANCO
function estadoBanco(): array {
  $pdo = Db::pdo();
  $tam = $pdo->query("SELECT ROUND(SUM(data_length + index_length) / 1048576, 1) FROM information_schema.tables WHERE table_schema = DATABASE()")->fetchColumn();
  $tabs = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()")->fetchColumn();
  return ['conexao' => 'ok', 'servidor' => (string)$pdo->query('SELECT VERSION()')->fetchColumn(), 'tamanho_mb' => (float)$tam, 'tabelas' => $tabs,
          'versao_esquema' => versaoAtualBanco($pdo), 'versao_esquema_disponivel' => versaoMaisRecente(),
          'usuario_do_app' => 'permissões limitadas (sem acesso ao banco de backup/administrativo)'];
}

function alertasSeguranca(array $c): array {
  $a = [];
  $add = function (string $nivel, string $codigo, string $msg) use (&$a) { $a[] = ['nivel' => $nivel, 'codigo' => $codigo, 'mensagem' => $msg]; };
  $adminsSemMfa = (int)Db::valor("SELECT COUNT(*) FROM usuarios WHERE confeitaria_id = @cid AND papel = 'admin' AND ativo = 1 AND removido_em IS NULL AND mfa_ativo = 0");
  if ($adminsSemMfa) $add('alto', 'admin_sem_mfa', "$adminsSemMfa administrador(es) sem verificação em duas etapas (MFA).");
  if ($c['config']['ip_restrito'] !== '1') $add('info', 'ip_livre', 'A restrição por lista de IPs autorizados está desligada (opcional).');
  if (empty($c['backup']['restrito'])) {
    if (!$c['backup']['ultimo_valido']) $add('alto', 'sem_backup', 'Nenhum backup verificado existe ainda. Gere um em Backups.');
    elseif (strtotime((string)$c['backup']['ultimo_valido']['iniciado_em']) < time() - 8 * 86400) $add('medio', 'backup_antigo', 'O último backup verificado tem mais de 8 dias.');
    if ($c['backup']['pasta_publica']) $add('alto', 'backup_publico', 'A pasta de backups está dentro da pasta pública do servidor. Mova-a para fora (config.php: backup_dir).');
    if (!$c['backup']['copia_externa']) $add('medio', 'sem_copia_externa', 'Nenhuma cópia externa de backup configurada (config.php: backup_externo). Backups só na hospedagem não protegem contra perda do servidor.');
  }
  if ($c['resumo']['falhas_24h'] >= 20) $add('medio', 'muitas_falhas', $c['resumo']['falhas_24h'] . ' falhas de login nas últimas 24 horas.');
  if ($c['resumo']['suspeitos_24h'] > 0) $add('alto', 'eventos_suspeitos', $c['resumo']['suspeitos_24h'] . ' evento(s) suspeito(s) nas últimas 24 horas.');
  $expirando = (int)Db::valor("SELECT COUNT(*) FROM chaves_api WHERE confeitaria_id = @cid AND revogada_em IS NULL AND expira_em IS NOT NULL AND expira_em < UTC_TIMESTAMP() + INTERVAL 14 DAY");
  if ($expirando) $add('medio', 'chave_expirando', "$expirando chave(s) de API expiram em até 14 dias.");
  if (!producao()) $add('info', 'ambiente_dev', 'O sistema está em modo de desenvolvimento.');
  if (empty(config()['email_remetente'])) $add('medio', 'sem_email', 'E-mail de recuperação não configurado (config.php: email_remetente). Os links de recuperação não chegam ao usuário.');
  return $a;
}

Rotas::get('/central-seguranca/resumo', function () {
  exigirPapel('admin');
  $f = filtroEventos();
  $n = fn(string $w) => (int)Db::valor("SELECT COUNT(*) FROM eventos_autenticacao e WHERE $f AND e.criado_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR AND $w");
  $resumo = [
    'logins_ok_24h' => $n("e.tipo = 'login' AND e.resultado = 'ok'"),
    'falhas_24h' => $n("e.tipo IN ('login','mfa') AND e.resultado = 'falha'"),
    'bloqueios_24h' => $n("e.resultado = 'bloqueado'"),
    'recuperacoes_24h' => $n("e.tipo LIKE 'recuperacao%'"),
    'suspeitos_24h' => $n('e.suspeito = 1'),
    'sessoes_ativas' => (int)Db::valor('SELECT COUNT(*) FROM sessoes_usuario WHERE confeitaria_id = @cid AND revogada_em IS NULL AND expira_em > UTC_TIMESTAMP()'),
    'usuarios_ativos' => (int)Db::valor("SELECT COUNT(*) FROM usuarios WHERE confeitaria_id = @cid AND ativo = 1 AND removido_em IS NULL AND papel <> 'cliente'"),
    'clientes' => (int)Db::valor("SELECT COUNT(*) FROM usuarios WHERE confeitaria_id = @cid AND ativo = 1 AND removido_em IS NULL AND papel = 'cliente'"),
    'chaves_ativas' => (int)Db::valor('SELECT COUNT(*) FROM chaves_api WHERE confeitaria_id = @cid AND revogada_em IS NULL AND (expira_em IS NULL OR expira_em > UTC_TIMESTAMP())'),
  ];
  $dir = null; $erroPasta = null;
  if (administradorPrincipal()) { try { $dir = pastaBackups(); } catch (Throwable $e) { $erroPasta = $e->getMessage(); } }
  $backup = !administradorPrincipal() ? ['restrito' => true, 'ultimo_valido' => null, 'copia_externa' => null, 'pasta_publica' => false, 'falhas_recentes' => 0, 'pendente_semanal' => false, 'criptografia' => true, 'erro_pasta' => null] : [
    'ultimo_valido' => Db::um("SELECT id, tipo, status, arquivo, tamanho, iniciado_em FROM backups WHERE status IN ('verificado','integro') AND removido_em IS NULL ORDER BY iniciado_em DESC LIMIT 1"),
    'pendente_semanal' => backupSemanalPendente(),
    'pasta_publica' => $dir !== null && backupNaPastaPublica($dir),
    'copia_externa' => ((config()['backup_externo'] ?? '') ?: null) !== null,
    'criptografia' => function_exists('openssl_encrypt') && in_array('aes-256-gcm', openssl_get_cipher_methods(), true),
    'falhas_recentes' => (int)Db::valor("SELECT COUNT(*) FROM backups WHERE status = 'falhou' AND iniciado_em > UTC_TIMESTAMP() - INTERVAL 30 DAY"),
    'erro_pasta' => $erroPasta,
  ];
  $c = ['resumo' => $resumo, 'config' => configSeguranca(), 'backup' => $backup];
  return $c + [
    'alertas' => alertasSeguranca($c),
    'banco' => estadoBanco(),
    'ip_atual' => ip(),
    'meu_mfa' => (bool)Db::valor('SELECT mfa_ativo FROM usuarios WHERE id = @uid'),
    'email_configurado' => !empty(config()['email_remetente']),
    'proxies_confiaveis' => count(config()['proxies_confiaveis'] ?? []),
  ];
});

// ===================================================================== USUÁRIOS
Rotas::get('/central-seguranca/usuarios', function () {
  exigirPapel('admin');
  $cliente = Req::q('papel') === 'cliente';
  return Db::todos("SELECT u.id, u.nome, u.email, u.papel, u.ativo, u.ultimo_acesso, u.mfa_ativo, u.senha_alterada_em, u.created_at,
      (SELECT COUNT(*) FROM sessoes_usuario s WHERE s.usuario_id = u.id AND s.revogada_em IS NULL AND s.expira_em > UTC_TIMESTAMP()) AS sessoes_ativas,
      (SELECT COUNT(*) FROM eventos_autenticacao e WHERE e.usuario_id = u.id AND e.tipo IN ('login','mfa') AND e.resultado = 'falha' AND e.criado_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR) AS falhas_24h
    FROM usuarios u WHERE u.confeitaria_id = @cid AND u.removido_em IS NULL AND u.papel " . ($cliente ? "= 'cliente'" : "<> 'cliente'") . ' ORDER BY u.nome LIMIT 500');
});

/** Recuperação assistida: gera o link de uso único e o envia ao usuário; o administrador nunca vê a senha. */
Rotas::post('/central-seguranca/usuarios/{id}/recuperacao', function ($a) {
  exigirPapel('admin');
  reautenticar(Req::$corpo);
  $alvo = Db::um('SELECT id, email, papel, ativo FROM usuarios WHERE id = :id AND confeitaria_id = @cid AND removido_em IS NULL', ['id' => $a['id']]);
  if (!$alvo) erro(404, 'Usuário não encontrado.');
  if ($alvo['id'] === Ctx::$uid) erro(400, 'Para a sua própria conta use “Esqueci minha senha” ou Minha conta.');
  if ($alvo['papel'] === 'admin' && !administradorPrincipal()) erro(403, 'Somente o administrador principal inicia a recuperação de outro administrador.');
  if (!$alvo['ativo']) erro(409, 'A conta está desativada.');
  $token = bin2hex(random_bytes(32));
  Db::exec('UPDATE tokens_recuperacao SET usado = 1 WHERE usuario_id = :u AND usado = 0', ['u' => $alvo['id']]);
  Db::exec('INSERT INTO tokens_recuperacao (id, usuario_id, token_hash, expira_em) VALUES (:id, :u, :h, UTC_TIMESTAMP() + INTERVAL 1 HOUR)',
    ['id' => uuid(), 'u' => $alvo['id'], 'h' => hash('sha256', $token)]);
  $link = urlAplicacao() . '/redefinir-senha?token=' . $token;
  $enviado = enviarEmailSistema((string)$alvo['email'], 'Recuperação de acesso — Souza Gourmet',
    "Um administrador iniciou a recuperação da sua conta.\n\nUse este link para criar uma nova senha (vale por 1 hora e só pode ser usado uma vez):\n$link\n\nSe você não esperava esta mensagem, avise a administração.");
  auditar('recuperacao_assistida', 'usuarios', $alvo['id'], null, ['enviado_por_email' => $enviado]);
  eventoAuth('recuperacao_assistida', 'ok', $alvo['id'], Ctx::$cid, null, $enviado ? 'link enviado por e-mail pelo administrador' : 'link gerado pelo administrador (e-mail não configurado)', false, Ctx::$sessaoId);
  // Sem e-mail configurado, o link é mostrado uma única vez ao administrador, para entregá-lo pessoalmente ao usuário
  return $enviado ? ['enviado' => true] : ['enviado' => false, 'link' => $link, 'validade_minutos' => 60];
});

Rotas::post('/central-seguranca/usuarios/{id}/revogar-sessoes', function ($a) {
  exigirPapel('admin');
  $alvo = Db::um('SELECT id, papel FROM usuarios WHERE id = :id AND confeitaria_id = @cid AND removido_em IS NULL', ['id' => $a['id']]);
  if (!$alvo) erro(404, 'Usuário não encontrado.');
  if ($alvo['papel'] === 'admin' && $alvo['id'] !== Ctx::$uid && !administradorPrincipal()) erro(403, 'Somente o administrador principal encerra sessões de outro administrador.');
  $n = revogarSessoes($alvo['id'], 'revogada_por_admin', $alvo['id'] === Ctx::$uid ? Ctx::$sessaoId : null, Ctx::$uid);
  auditar('revogar_sessoes', 'usuarios', $alvo['id'], null, ['sessoes' => $n]);
  eventoAuth('sessao_revogada', 'ok', $alvo['id'], Ctx::$cid, null, "$n sessão(ões) encerrada(s) pelo administrador", false, Ctx::$sessaoId);
  return ['revogadas' => $n];
});

// ===================================================================== SESSÕES E EVENTOS
Rotas::get('/central-seguranca/sessoes', function () {
  exigirPapel('admin');
  $l = Db::todos("SELECT s.id, s.usuario_id, u.nome, u.email, u.papel, s.ip, s.dispositivo, s.user_agent, s.criada_em, s.ultima_atividade, s.expira_em
                    FROM sessoes_usuario s JOIN usuarios u ON u.id = s.usuario_id
                   WHERE s.confeitaria_id = @cid AND s.revogada_em IS NULL AND s.expira_em > UTC_TIMESTAMP() AND u.ativo = 1
                   ORDER BY s.ultima_atividade DESC LIMIT 500");
  foreach ($l as &$s) $s['atual'] = $s['id'] === Ctx::$sessaoId;
  return $l;
});

Rotas::post('/central-seguranca/sessoes/{id}/revogar', function ($a) {
  exigirPapel('admin');
  $s = Db::um('SELECT s.id, s.usuario_id, u.papel FROM sessoes_usuario s JOIN usuarios u ON u.id = s.usuario_id WHERE s.id = :id AND s.confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$s) erro(404, 'Sessão não encontrada.');
  if ($s['id'] === Ctx::$sessaoId) erro(400, 'Esta é a sua sessão atual. Use “Sair” para encerrá-la.');
  if ($s['papel'] === 'admin' && !administradorPrincipal()) erro(403, 'Somente o administrador principal encerra sessões de outro administrador.');
  Db::exec("UPDATE sessoes_usuario SET revogada_em = UTC_TIMESTAMP(), motivo = 'revogada_por_admin', revogada_por = @uid WHERE id = :id AND revogada_em IS NULL", ['id' => $s['id']]);
  auditar('revogar_sessao', 'sessoes_usuario', $s['id'], null, ['usuario_id' => $s['usuario_id']]);
  eventoAuth('sessao_revogada', 'ok', $s['usuario_id'], Ctx::$cid, null, 'sessão encerrada pelo administrador', false, Ctx::$sessaoId);
  return ['ok' => true];
});

Rotas::get('/central-seguranca/eventos', function () {
  exigirPapel('admin');
  $w = [filtroEventos()]; $p = [];
  if (Req::q('tipo')) { $w[] = 'e.tipo = :t'; $p['t'] = (string)Req::q('tipo'); }
  if (Req::q('resultado')) { $w[] = 'e.resultado = :r'; $p['r'] = (string)Req::q('resultado'); }
  if (Req::q('usuario_id')) { $w[] = 'e.usuario_id = :u'; $p['u'] = (string)Req::q('usuario_id'); }
  if (Req::q('ip')) { $w[] = 'e.ip = :ip'; $p['ip'] = (string)Req::q('ip'); }
  if (Req::q('suspeitos') === '1') $w[] = 'e.suspeito = 1';
  if (dataValida(Req::q('de'))) { $p['de'] = Req::q('de'); $w[] = dataLocal('e.criado_em') . ' >= :de'; }
  if (dataValida(Req::q('ate'))) { $p['ate'] = Req::q('ate'); $w[] = dataLocal('e.criado_em') . ' <= :ate'; }
  return Db::todos('SELECT e.id, e.tipo, e.resultado, e.usuario_id, u.nome AS usuario_nome, e.email_mascarado, e.ip, e.dispositivo, e.user_agent, e.detalhes, e.suspeito, e.sessao_id, e.criado_em
                      FROM eventos_autenticacao e LEFT JOIN usuarios u ON u.id = e.usuario_id
                     WHERE ' . implode(' AND ', $w) . ' ORDER BY e.id DESC LIMIT 500', $p);
});

/** Relatório diário (fuso de São Paulo) e histórico dos últimos 14 dias. */
Rotas::get('/central-seguranca/relatorio', function () {
  exigirPapel('admin');
  $dia = dataValida(Req::q('data')) ? (string)Req::q('data') : hojeSP();
  $f = filtroEventos();
  $d = dataLocal('e.criado_em');
  $um = fn(string $sel, string $w = '1=1') => Db::valor("SELECT $sel FROM eventos_autenticacao e WHERE $f AND $d = :d AND $w", ['d' => $dia]);
  $do_dia = [
    'data' => $dia,
    'acessos' => (int)$um('COUNT(*)', "e.tipo = 'login' AND e.resultado = 'ok'"),
    'usuarios_distintos' => (int)$um('COUNT(DISTINCT e.usuario_id)', "e.tipo = 'login' AND e.resultado = 'ok'"),
    'falhas' => (int)$um('COUNT(*)', "e.tipo IN ('login','mfa') AND e.resultado = 'falha'"),
    'bloqueios' => (int)$um('COUNT(*)', "e.resultado = 'bloqueado'"),
    'recuperacoes' => (int)$um('COUNT(*)', "e.tipo LIKE 'recuperacao%'"),
    'logouts' => (int)$um('COUNT(*)', "e.tipo = 'logout'"),
    'suspeitos' => (int)$um('COUNT(*)', 'e.suspeito = 1'),
    'ips_distintos' => (int)$um('COUNT(DISTINCT e.ip)'),
  ];
  $ate = $dia; $de = addDias($dia, -13);
  $serie = Db::todos("SELECT $d AS data, SUM(e.tipo = 'login' AND e.resultado = 'ok') AS acessos, SUM(e.tipo IN ('login','mfa') AND e.resultado = 'falha') AS falhas,
                             SUM(e.resultado = 'bloqueado') AS bloqueios, SUM(e.suspeito = 1) AS suspeitos
                        FROM eventos_autenticacao e WHERE $f AND $d BETWEEN :de AND :ate GROUP BY $d ORDER BY $d", ['de' => $de, 'ate' => $ate]);
  $ipsFalhos = Db::todos("SELECT e.ip, COUNT(*) AS falhas FROM eventos_autenticacao e WHERE $f AND $d = :d AND e.tipo IN ('login','mfa') AND e.resultado = 'falha' GROUP BY e.ip ORDER BY falhas DESC LIMIT 10", ['d' => $dia]);
  $ultimos = Db::todos("SELECT u.id, u.nome, u.papel, u.ultimo_acesso FROM usuarios u WHERE u.confeitaria_id = @cid AND u.removido_em IS NULL AND u.papel <> 'cliente' ORDER BY u.ultimo_acesso DESC LIMIT 20");
  $alteracoes = Db::todos("SELECT a.acao, a.entidade, a.created_at, u.nome AS usuario_nome FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id
                            WHERE a.confeitaria_id = @cid AND " . dataLocal('a.created_at') . " = :d AND a.entidade IN ('usuarios','sessoes_usuario','config_seguranca','ips_autorizados','chaves_api') ORDER BY a.created_at DESC LIMIT 50", ['d' => $dia]);
  $retencao = (int)configSeguranca()['retencao_dias'];
  return ['dia' => $do_dia, 'serie' => $serie, 'ips_com_falhas' => $ipsFalhos, 'ultimos_acessos' => $ultimos, 'alteracoes_de_conta' => $alteracoes,
          'retencao_dias' => $retencao, 'aviso_privacidade' => "Os registros de acesso (incluindo IP e navegador) são mantidos por $retencao dias e depois apagados automaticamente."];
});

// ===================================================================== POLÍTICA, IPs AUTORIZADOS E REDE
Rotas::put('/central-seguranca/configuracao', function () {
  exigirPapel('admin');
  $c = Req::$corpo;
  reautenticar($c);
  $atual = configSeguranca(); $novo = [];
  if (array_key_exists('retencao_dias', $c)) { $v = (int)$c['retencao_dias']; if ($v < 30 || $v > 730) erro(400, 'Dados inválidos. retencao_dias: use de 30 a 730 dias.'); $novo['retencao_dias'] = (string)$v; }
  if (array_key_exists('sessao_admin_min', $c)) { $v = (int)$c['sessao_admin_min']; if ($v < 15 || $v > 720) erro(400, 'Dados inválidos. sessao_admin_min: use de 15 a 720 minutos.'); $novo['sessao_admin_min'] = (string)$v; }
  if (array_key_exists('exigir_mfa_admin', $c)) {
    $v = $c['exigir_mfa_admin'] === true || $c['exigir_mfa_admin'] === '1' || $c['exigir_mfa_admin'] === 1;
    // Evita trancar a própria conta: o administrador que liga a exigência precisa já ter o MFA ativo
    if ($v && !Db::valor('SELECT mfa_ativo FROM usuarios WHERE id = @uid')) erro(409, 'Ative a verificação em duas etapas na sua conta antes de exigi-la de todos os administradores.');
    $novo['exigir_mfa_admin'] = $v ? '1' : '0';
  }
  if (array_key_exists('ip_restrito', $c)) {
    $v = $c['ip_restrito'] === true || $c['ip_restrito'] === '1' || $c['ip_restrito'] === 1;
    if ($v && !ipAutorizado(Ctx::$cid, ip())) erro(409, 'Para ligar a restrição, o seu IP atual (' . ip() . ') precisa estar na lista de IPs autorizados; senão você perderia o acesso.');
    $novo['ip_restrito'] = $v ? '1' : '0';
  }
  foreach ($novo as $k => $v) gravarConfigSeguranca($k, $v);
  if ($novo) auditar('alterar_politica_seguranca', 'config_seguranca', null, null, ['de' => array_intersect_key($atual, $novo), 'para' => $novo]);
  return ['ok' => true, 'config' => array_merge($atual, $novo)];
});

Rotas::get('/central-seguranca/ips', function () {
  exigirPapel('admin');
  return ['ip_atual' => ip(), 'restrito' => configSeguranca()['ip_restrito'] === '1', 'atual_autorizado' => ipAutorizado(Ctx::$cid, ip()),
          'lista' => Db::todos('SELECT i.id, i.cidr, i.descricao, i.created_at, u.nome AS criado_por_nome FROM ips_autorizados i LEFT JOIN usuarios u ON u.id = i.criado_por WHERE i.confeitaria_id = @cid ORDER BY i.created_at')];
});

Rotas::post('/central-seguranca/ips', function () {
  exigirPapel('admin');
  $c = Req::$corpo;
  reautenticar($c);
  $cidr = trim((string)($c['cidr'] ?? ''));
  if (!cidrValido($cidr)) erro(400, 'Dados inválidos. cidr: informe um IP (ex.: 203.0.113.10) ou faixa (ex.: 203.0.113.0/24).');
  $desc = mb_substr(trim((string)($c['descricao'] ?? '')), 0, 120);
  if ((int)Db::valor('SELECT COUNT(*) FROM ips_autorizados WHERE confeitaria_id = @cid') >= 50) erro(409, 'Limite de 50 endereços autorizados atingido.');
  if (Db::valor('SELECT 1 FROM ips_autorizados WHERE confeitaria_id = @cid AND cidr = :c', ['c' => $cidr])) erro(409, 'Este endereço já está na lista.');
  $id = uuid();
  Db::exec('INSERT INTO ips_autorizados (id, confeitaria_id, cidr, descricao, criado_por) VALUES (:id, @cid, :c, :d, @uid)', ['id' => $id, 'c' => $cidr, 'd' => $desc !== '' ? $desc : null]);
  auditar('autorizar_ip', 'ips_autorizados', $id, null, ['cidr' => $cidr]);
  criado();
  return ['id' => $id];
});

Rotas::del('/central-seguranca/ips/{id}', function ($a) {
  exigirPapel('admin');
  reautenticar(Req::$corpo);
  $r = Db::um('SELECT id, cidr FROM ips_autorizados WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$r) erro(404, 'Endereço não encontrado.');
  if (configSeguranca()['ip_restrito'] === '1') {
    $restantes = array_column(Db::todos('SELECT cidr FROM ips_autorizados WHERE confeitaria_id = @cid AND id <> :id', ['id' => $a['id']]), 'cidr');
    if (!ipEmLista(ip(), $restantes)) erro(409, 'Remover este endereço bloquearia o seu acesso atual. Desligue a restrição antes ou autorize outro endereço seu.');
  }
  Db::exec('DELETE FROM ips_autorizados WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  auditar('remover_ip_autorizado', 'ips_autorizados', $a['id'], null, ['cidr' => $r['cidr']]);
  return ['ok' => true];
});

/** Ajuda a descobrir se a conexão do administrador tem IP estático ou dinâmico, com base nos acessos reais registrados. */
Rotas::get('/central-seguranca/rede', function () {
  exigirPapel('admin');
  $ips = Db::todos("SELECT ip, COUNT(*) AS acessos, MIN(criado_em) AS primeiro, MAX(criado_em) AS ultimo FROM eventos_autenticacao
                     WHERE usuario_id = @uid AND tipo = 'login' AND resultado = 'ok' AND criado_em > UTC_TIMESTAMP() - INTERVAL 30 DAY GROUP BY ip ORDER BY ultimo DESC LIMIT 20");
  $n = count($ips);
  $avaliacao = $n === 0 ? 'Ainda não há acessos suficientes para avaliar.'
    : ($n === 1 ? 'Seu IP não mudou nos últimos 30 dias: pode ser estático ou dinâmico de longa duração. Confirme com seu provedor antes de restringir por IP.'
    : "Seu IP mudou $n vez(es) em 30 dias: a conexão parece ter IP DINÂMICO. Prefira autorizar a faixa do provedor (CIDR) ou usar apenas MFA, para não se bloquear.");
  return ['ip_atual' => ip(), 'ips_30_dias' => $ips, 'avaliacao' => $avaliacao, 'proxies_confiaveis_configurados' => count(config()['proxies_confiaveis'] ?? []),
          'observacao' => 'Cabeçalhos X-Forwarded-For só são considerados quando a conexão vem de um proxy listado em config.php (proxies_confiaveis).'];
});

// ===================================================================== MFA (cada usuário gerencia o próprio)
Rotas::get('/conta/mfa', function () {
  $u = Db::um('SELECT mfa_ativo, mfa_codigos_reserva FROM usuarios WHERE id = @uid');
  return ['ativo' => (bool)$u['mfa_ativo'], 'codigos_reserva_restantes' => count(json_decode((string)$u['mfa_codigos_reserva'], true) ?: []),
          'obrigatorio' => Ctx::$papel === 'admin' && configSeguranca()['exigir_mfa_admin'] === '1'];
});

Rotas::post('/conta/mfa/iniciar', function () {
  if (Ctx::$papel === 'cliente') erro(403, 'A verificação em duas etapas está disponível para a equipe.');
  if (Db::valor('SELECT mfa_ativo FROM usuarios WHERE id = @uid')) erro(409, 'A verificação em duas etapas já está ativa.');
  $segredo = base32Codificar(random_bytes(20));
  Db::exec('UPDATE usuarios SET mfa_segredo = :s, mfa_ultimo_passo = NULL WHERE id = @uid', ['s' => cifrarSegredo($segredo, 'mfa')]);
  $email = (string)Ctx::$usuario['email'];
  return ['segredo' => $segredo, 'uri' => 'otpauth://totp/' . rawurlencode('Souza Gourmet:' . $email) . '?secret=' . $segredo . '&issuer=' . rawurlencode('Souza Gourmet') . '&algorithm=SHA1&digits=6&period=30'];
});

Rotas::post('/conta/mfa/confirmar', function () {
  limitar('mfa-conf:' . Ctx::$uid);
  $u = Db::um('SELECT id, mfa_ativo, mfa_segredo FROM usuarios WHERE id = @uid');
  if ($u['mfa_ativo']) erro(409, 'A verificação em duas etapas já está ativa.');
  $segredo = $u['mfa_segredo'] ? decifrarSegredo((string)$u['mfa_segredo'], 'mfa') : null;
  if ($segredo === null) erro(400, 'Inicie a configuração primeiro.');
  $passo = totpConferir($segredo, (string)(Req::$corpo['codigo'] ?? ''));
  if ($passo === null) { eventoAuth('mfa', 'falha', Ctx::$uid, Ctx::$cid, null, 'código incorreto ao ativar o MFA'); erro(400, 'Código incorreto. Confira a hora do celular e tente de novo.'); }
  $codigos = []; $hashes = [];
  for ($i = 0; $i < 8; $i++) { $c = bin2hex(random_bytes(3)) . '-' . bin2hex(random_bytes(3)); $codigos[] = $c; $hashes[] = hash('sha256', $c); }
  Db::exec('UPDATE usuarios SET mfa_ativo = 1, mfa_ultimo_passo = :p, mfa_codigos_reserva = :c WHERE id = @uid', ['p' => $passo, 'c' => json_encode($hashes)]);
  Db::exec('DELETE FROM tentativas_acesso WHERE chave = :c', ['c' => substr('mfa-conf:' . Ctx::$uid, 0, 255)]);
  auditar('ativar_mfa', 'usuarios', Ctx::$uid);
  eventoAuth('mfa_ativado', 'ok', Ctx::$uid, Ctx::$cid, null, null, false, Ctx::$sessaoId);
  // Os códigos de emergência aparecem uma única vez; no banco ficam só os hashes
  return ['ativo' => true, 'codigos_reserva' => $codigos];
});

Rotas::post('/conta/mfa/desativar', function () {
  reautenticar(Req::$corpo);
  if (Ctx::$papel === 'admin' && configSeguranca()['exigir_mfa_admin'] === '1') erro(409, 'A política exige MFA para administradores. Desligue a exigência antes.');
  Db::exec('UPDATE usuarios SET mfa_ativo = 0, mfa_segredo = NULL, mfa_codigos_reserva = NULL, mfa_ultimo_passo = NULL WHERE id = @uid');
  auditar('desativar_mfa', 'usuarios', Ctx::$uid);
  eventoAuth('mfa_desativado', 'ok', Ctx::$uid, Ctx::$cid, null, null, false, Ctx::$sessaoId);
  return ['ativo' => false];
});

// ===================================================================== CHAVES DE API
function chaveApiVisivel(array $k): array {
  unset($k['segredo_hash']); // o hash nunca sai do servidor
  $k['escopos'] = json_decode((string)$k['escopos'], true) ?: [];
  return $k;
}

Rotas::get('/central-seguranca/chaves', function () {
  exigirPapel('admin');
  $l = Db::todos('SELECT k.*, (SELECT COUNT(*) FROM chaves_api_uso u WHERE u.chave_id = k.id AND u.criado_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR) AS usos_24h
                    FROM chaves_api k WHERE k.confeitaria_id = @cid ORDER BY k.created_at DESC LIMIT 200');
  return ['chaves' => array_map('chaveApiVisivel', $l), 'escopos_disponiveis' => ESCOPOS_API, 'ambiente_do_sistema' => producao() ? 'producao' : 'desenvolvimento'];
});

function validarCorpoChave(array $c): array {
  $nome = trim((string)($c['nome'] ?? ''));
  if (mb_strlen($nome) < 3 || mb_strlen($nome) > 80) erro(400, 'Dados inválidos. nome: de 3 a 80 caracteres.');
  $amb = (string)($c['ambiente'] ?? 'producao');
  if (!in_array($amb, ['producao', 'desenvolvimento'], true)) erro(400, 'Dados inválidos. ambiente: producao ou desenvolvimento.');
  $esc = array_values(array_unique(array_filter((array)($c['escopos'] ?? []), 'is_string')));
  if (!$esc || array_diff($esc, array_keys(ESCOPOS_API))) erro(400, 'Dados inválidos. escopos: escolha ao menos um escopo válido.');
  $lim = (int)($c['limite_por_hora'] ?? 600);
  if ($lim < 10 || $lim > 10000) erro(400, 'Dados inválidos. limite_por_hora: de 10 a 10000.');
  $exp = null;
  if (!empty($c['expira_em'])) {
    if (!dataValida((string)$c['expira_em']) || (string)$c['expira_em'] <= hojeSP()) erro(400, 'Dados inválidos. expira_em: informe uma data futura (AAAA-MM-DD).');
    $exp = $c['expira_em'] . ' 23:59:59';
  }
  return ['nome' => $nome, 'ambiente' => $amb, 'escopos' => $esc, 'limite' => $lim, 'expira' => $exp];
}

Rotas::post('/central-seguranca/chaves', function () {
  exigirPapel('admin');
  $c = Req::$corpo;
  reautenticar($c);
  $d = validarCorpoChave($c);
  if ((int)Db::valor('SELECT COUNT(*) FROM chaves_api WHERE confeitaria_id = @cid AND revogada_em IS NULL') >= 20) erro(409, 'Limite de 20 chaves ativas. Revogue chaves que não usa mais.');
  $g = gerarChaveApi($d['ambiente']);
  $id = uuid();
  Db::exec('INSERT INTO chaves_api (id, confeitaria_id, nome, prefixo, segredo_hash, ambiente, escopos, limite_por_hora, expira_em, criado_por) VALUES (:id, @cid, :n, :p, :h, :a, :e, :l, :x, @uid)',
    ['id' => $id, 'n' => $d['nome'], 'p' => $g['prefixo'], 'h' => $g['segredo_hash'], 'a' => $d['ambiente'], 'e' => json_encode($d['escopos']), 'l' => $d['limite'], 'x' => $d['expira']]);
  auditar('criar_chave_api', 'chaves_api', $id, null, ['nome' => $d['nome'], 'prefixo' => $g['prefixo'], 'ambiente' => $d['ambiente'], 'escopos' => $d['escopos']]);
  criado();
  return ['id' => $id, 'prefixo' => $g['prefixo'], 'chave' => $g['chave_completa'], 'aviso' => 'Copie a chave agora: ela não será exibida novamente.'];
});

/** Rotação: cria uma chave nova com as mesmas permissões e mantém a antiga por 24 h (transição sem interrupção), depois ela expira. */
Rotas::post('/central-seguranca/chaves/{id}/rotacionar', function ($a) {
  exigirPapel('admin');
  reautenticar(Req::$corpo);
  $k = Db::um('SELECT * FROM chaves_api WHERE id = :id AND confeitaria_id = @cid AND revogada_em IS NULL', ['id' => $a['id']]);
  if (!$k) erro(404, 'Chave não encontrada ou já revogada.');
  $g = gerarChaveApi((string)$k['ambiente']);
  $novo = uuid();
  Db::exec('INSERT INTO chaves_api (id, confeitaria_id, nome, prefixo, segredo_hash, ambiente, escopos, limite_por_hora, expira_em, substitui_id, criado_por) VALUES (:id, @cid, :n, :p, :h, :a, :e, :l, NULL, :s, @uid)',
    ['id' => $novo, 'n' => $k['nome'], 'p' => $g['prefixo'], 'h' => $g['segredo_hash'], 'a' => $k['ambiente'], 'e' => $k['escopos'], 'l' => $k['limite_por_hora'], 's' => $k['id']]);
  Db::exec('UPDATE chaves_api SET expira_em = LEAST(COALESCE(expira_em, UTC_TIMESTAMP() + INTERVAL 24 HOUR), UTC_TIMESTAMP() + INTERVAL 24 HOUR) WHERE id = :id', ['id' => $k['id']]);
  auditar('rotacionar_chave_api', 'chaves_api', $k['id'], null, ['antiga' => $k['prefixo'], 'nova' => $g['prefixo']]);
  criado();
  return ['id' => $novo, 'prefixo' => $g['prefixo'], 'chave' => $g['chave_completa'], 'aviso' => 'Copie a nova chave agora. A chave antiga continua valendo por 24 horas e depois expira.'];
});

Rotas::post('/central-seguranca/chaves/{id}/revogar', function ($a) {
  exigirPapel('admin');
  reautenticar(Req::$corpo);
  $k = Db::um('SELECT id, prefixo FROM chaves_api WHERE id = :id AND confeitaria_id = @cid AND revogada_em IS NULL', ['id' => $a['id']]);
  if (!$k) erro(404, 'Chave não encontrada ou já revogada.');
  Db::exec('UPDATE chaves_api SET revogada_em = UTC_TIMESTAMP() WHERE id = :id', ['id' => $k['id']]);
  auditar('revogar_chave_api', 'chaves_api', $k['id'], null, ['prefixo' => $k['prefixo']]);
  return ['ok' => true];
});

Rotas::get('/central-seguranca/chaves/{id}/uso', function ($a) {
  exigirPapel('admin');
  if (!Db::valor('SELECT 1 FROM chaves_api WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']])) erro(404, 'Chave não encontrada.');
  return Db::todos('SELECT rota, metodo, status, ip, criado_em FROM chaves_api_uso WHERE chave_id = :id ORDER BY id DESC LIMIT 200', ['id' => $a['id']]);
});

// ===================================================================== BACKUPS (leitura; restauração continua em /backups/{id}/restaurar)
Rotas::get('/central-seguranca/backups', function () {
  exigirAdministradorPrincipal(); // os backups contêm os dados de todas as contas do servidor
  $l = Db::todos('SELECT id, tipo, status, arquivo, tamanho, iniciado_em, concluido_em, removido_em, erro FROM backups ORDER BY iniciado_em DESC LIMIT 30');
  return ['backups' => $l, 'pendente_semanal' => backupSemanalPendente(), 'configuracao' => configBackup(),
          'restauracao' => 'A restauração é feita em Backups → Restaurar, apenas pelo administrador principal, com confirmação digitada e senha. Antes de restaurar, o sistema cria um backup de segurança do estado atual.'];
});

// ===================================================================== API PÚBLICA COM CHAVE (somente leitura)
Rotas::publica('GET', '/v1/status', function () {
  $k = autenticarChaveApi('status:ler');
  return ['ok' => true, 'ambiente' => producao() ? 'producao' : 'desenvolvimento', 'hora_servidor' => gmdate('c'), 'chave' => $k['prefixo']];
});

Rotas::publica('GET', '/v1/produtos', function () {
  $k = autenticarChaveApi('produtos:ler');
  return Db::todos("SELECT id, nome, descricao, preco_venda, preco_promocional FROM produtos WHERE confeitaria_id = :c AND status = 'ativo' ORDER BY nome LIMIT 500", ['c' => $k['confeitaria_id']]);
});
