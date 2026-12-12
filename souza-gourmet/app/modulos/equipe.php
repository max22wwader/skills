<?php
/**
 * Equipe: funcionários e clientes (conversão, LGPD), permissões, auditoria, ponto, banco de horas,
 * recados e mensagens internas, metas de vendas, painel do funcionário e acompanhamento da equipe.
 * Toda permissão é conferida aqui no servidor (não basta esconder botões na interface).
 */
declare(strict_types=1);

const TIPOS_PONTO = ['entrada', 'saida_intervalo', 'retorno_intervalo', 'saida'];
/** Próximas marcações permitidas depois de cada tipo (null = nenhuma marcação no dia). */
const SEQUENCIA_PONTO = [
  '' => ['entrada'], 'entrada' => ['saida_intervalo', 'saida'], 'saida_intervalo' => ['retorno_intervalo'],
  'retorno_intervalo' => ['saida_intervalo', 'saida'], 'saida' => ['entrada'],
];
const STATUS_ABERTOS = ['recebido', 'aguardando_confirmacao', 'confirmado', 'em_producao', 'pronto', 'saiu_entrega'];

function tzLocal(): DateTimeZone { static $tz; return $tz ??= new DateTimeZone('America/Sao_Paulo'); }
function utcParaLocal(string $utc): DateTimeImmutable { return (new DateTimeImmutable(str_replace(['T', 'Z'], [' ', ''], $utc), new DateTimeZone('UTC')))->setTimezone(tzLocal()); }
function localParaUtc(string $data, string $hora): string {
  return (new DateTimeImmutable("$data $hora", tzLocal()))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}
function usuarioDaEquipe(string $id): array {
  $u = Db::um("SELECT id, nome, email, papel, ativo, telefone, cliente_id FROM usuarios WHERE id = :id AND confeitaria_id = @cid", ['id' => $id]);
  if (!$u) erro(404, 'Usuário não encontrado.');
  return $u;
}
/** O funcionário só vê os próprios dados; o administrador vê de qualquer um. */
function alvoUsuario(?string $pedido): string {
  if ($pedido === null || $pedido === '' || $pedido === Ctx::$uid) return Ctx::$uid;
  exigirPapel('admin');
  usuarioDaEquipe($pedido);
  return $pedido;
}

// ===================================================================== FUNCIONÁRIOS
const ESQ_PERFIL = [
  'cargo' => ['textoOpc', 'max' => 80],
  'jornada_diaria_min' => ['inteiro', 'min' => 0, 'max' => 1440, 'padrao' => 480],
  'dias_trabalho' => ['texto', 'max' => 20, 'padrao' => '1,2,3,4,5'],
  'hora_entrada' => ['horaOpc'],
  'tolerancia_min' => ['inteiro', 'min' => 0, 'max' => 240, 'padrao' => 10],
  'data_admissao' => DATAO,
];
function salvarPerfil(string $uid, array $c): void {
  $p = array_intersect_key(validar(ESQ_PERFIL, $c), ESQ_PERFIL);
  if (!preg_match('/^[0-6](,[0-6])*$/', $p['dias_trabalho'])) erro(400, 'Dados inválidos. dias_trabalho: use números de 0 (domingo) a 6 (sábado) separados por vírgula');
  $id = Db::valor('SELECT id FROM perfis_funcionario WHERE usuario_id = :u AND confeitaria_id = @cid', ['u' => $uid]);
  if ($id) Db::atualizar('perfis_funcionario', $id, $p);
  else Db::inserir('perfis_funcionario', $p + ['usuario_id' => $uid]);
}

Rotas::get('/equipe/funcionarios', function () {
  exigirPapel('admin');
  return Db::todos(
    "SELECT u.id, u.nome, u.email, u.papel, u.ativo, u.telefone, u.cliente_id, u.ultimo_acesso, u.created_at,
            pf.cargo, pf.jornada_diaria_min, pf.dias_trabalho, pf.hora_entrada, pf.tolerancia_min, pf.data_admissao
       FROM usuarios u LEFT JOIN perfis_funcionario pf ON pf.usuario_id = u.id
      WHERE u.confeitaria_id = @cid AND u.papel <> 'cliente' AND u.removido_em IS NULL ORDER BY u.ativo DESC, u.nome");
});

Rotas::post('/equipe/funcionarios', function () {
  exigirPapel('admin');
  $c = Req::$corpo;
  // "Cadastrar funcionário": o perfil é sempre FUNCIONÁRIO, qualquer 'papel' enviado pelo navegador é ignorado.
  $d = validar(['nome' => T(120, 2), 'email' => ['email'], 'telefone' => ['textoOpc', 'max' => 40]], $c);
  $d['papel'] = 'operador';
  $senha = validarSenha($c['senha'] ?? null);
  if (Db::valor('SELECT 1 FROM usuarios WHERE email = :e', ['e' => $d['email']])) erro(409, 'Já existe um usuário com este e-mail.');
  $id = uuid();
  Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, telefone, preferencias) VALUES (:id, @cid, :n, :e, :h, :p, :t, '{}')",
    ['id' => $id, 'n' => $d['nome'], 'e' => $d['email'], 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12]), 'p' => $d['papel'], 't' => $d['telefone']]);
  salvarPerfil($id, $c);
  auditar('criar_funcionario', 'usuarios', $id, null, ['nome' => $d['nome'], 'papel' => $d['papel']]);
  criado();
  return ['id' => $id];
});

Rotas::put('/equipe/funcionarios/{id}', function ($a) {
  exigirPapel('admin');
  $u = usuarioDaEquipe($a['id']);
  if ($u['papel'] === 'cliente') erro(400, 'Este usuário é cliente. Use “Converter em funcionário”.');
  if ($u['papel'] === 'admin' && $a['id'] !== Ctx::$uid && (Req::$corpo['ativo'] ?? true) !== true) erro(403, 'Administradores só podem ser desativados pelo procedimento do sistema.');
  $c = Req::$corpo;
  $d = validar(['nome' => T(120, 2), 'telefone' => ['textoOpc', 'max' => 40], 'ativo' => ['bool', 'padrao' => true]], $c);
  if ($a['id'] === Ctx::$uid && !$d['ativo']) erro(400, 'Você não pode desativar o próprio usuário.');
  Db::exec('UPDATE usuarios SET nome = :n, telefone = :t, ativo = :a WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id'], 'n' => $d['nome'], 't' => $d['telefone'], 'a' => $d['ativo']]);
  salvarPerfil($a['id'], $c);
  if ($u['ativo'] !== $d['ativo']) auditar($d['ativo'] ? 'reativar_usuario' : 'desativar_usuario', 'usuarios', $a['id']);
  return ['ok' => true];
});

Rotas::del('/equipe/funcionarios/{id}', function ($a) {
  removerUsuarioEquipe($a['id']); // somente administrador; nunca a própria conta nem outro administrador
  return ['ok' => true];
});

// Permissões configuráveis do funcionário
Rotas::get('/equipe/permissoes', function () {
  exigirPapel('admin');
  return permissoesFuncionario();
});
Rotas::put('/equipe/permissoes', function () {
  exigirPapel('admin');
  $d = validar([
    'cancelar_venda' => ['bool'], 'desconto_maximo' => ['perc', 'max' => 1], 'ajustar_estoque' => ['bool'],
    'vender_sem_estoque' => ['bool'], 'alterar_status_pedido' => ['bool'], 'ver_financeiro' => ['bool'],
  ], Req::$corpo);
  $antes = permissoesFuncionario();
  Db::exec('UPDATE confeitarias SET permissoes_funcionario = :p WHERE id = @cid', ['p' => json_encode($d)]);
  auditar('alterar_permissoes', 'confeitarias', Ctx::$cid, null, ['antes' => $antes, 'depois' => $d]);
  return $d;
});

// ===================================================================== CLIENTES (contas, conversão, LGPD)
Rotas::get('/equipe/clientes', function () {
  exigirPapel('admin');
  return Db::todos(
    "SELECT c.id, c.nome, c.telefone, c.email, c.bairro, c.cidade, c.created_at, c.exclusao_solicitada_em, c.anonimizado_em,
            u.id AS usuario_id, u.papel AS usuario_papel, u.ativo AS usuario_ativo, u.ultimo_acesso,
            (SELECT count(*) FROM pedidos p WHERE p.cliente_id = c.id AND p.confeitaria_id = @cid) AS pedidos,
            (SELECT COALESCE(sum(p.total),0) FROM pedidos p WHERE p.cliente_id = c.id AND p.confeitaria_id = @cid AND p.status = 'entregue') AS total_comprado
       FROM clientes c LEFT JOIN usuarios u ON u.cliente_id = c.id
      WHERE c.confeitaria_id = @cid ORDER BY c.exclusao_solicitada_em IS NULL, c.nome LIMIT 2000");
});

/** Cliente → funcionário: a mesma pessoa passa a ter os dois perfis; histórico de compras preservado. */
Rotas::post('/equipe/clientes/{id}/converter-em-funcionario', function ($a) {
  exigirPapel('admin');
  $cli = Db::um('SELECT * FROM clientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$cli) erro(404, 'Cliente não encontrado.');
  if ($cli['anonimizado_em']) erro(409, 'Cliente anonimizado não pode ser convertido.');
  $c = Req::$corpo;
  $u = Db::um('SELECT id, papel FROM usuarios WHERE cliente_id = :c', ['c' => $cli['id']]);
  if ($u) {
    if ($u['papel'] !== 'cliente') erro(409, 'Este cliente já é da equipe.');
    Db::exec("UPDATE usuarios SET papel = 'operador', ativo = 1 WHERE id = :id AND confeitaria_id = @cid", ['id' => $u['id']]);
    $uid = $u['id'];
  } else {
    $d = validar(['email' => ['email']], $c + ['email' => $cli['email']]);
    $senha = validarSenha($c['senha'] ?? null);
    if (Db::valor('SELECT 1 FROM usuarios WHERE email = :e', ['e' => $d['email']])) erro(409, 'Já existe um usuário com este e-mail.');
    $uid = uuid();
    Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, telefone, cliente_id, preferencias) VALUES (:id, @cid, :n, :e, :h, 'operador', :t, :c, '{}')",
      ['id' => $uid, 'n' => $cli['nome'], 'e' => $d['email'], 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12]), 't' => $cli['telefone'], 'c' => $cli['id']]);
  }
  salvarPerfil($uid, $c);
  auditar('converter_cliente_funcionario', 'usuarios', $uid, $c['justificativa'] ?? null, ['cliente_id' => $cli['id']]);
  return ['usuario_id' => $uid];
});

/** Funcionário → cliente: deixa a equipe, mantém o histórico (ponto, vendas) e passa a acessar a loja. */
Rotas::post('/equipe/funcionarios/{id}/converter-em-cliente', function ($a) {
  exigirPapel('admin');
  if ($a['id'] === Ctx::$uid) erro(400, 'Você não pode converter o próprio usuário.');
  $u = usuarioDaEquipe($a['id']);
  if ($u['papel'] === 'cliente') erro(409, 'Este usuário já é cliente.');
  if ($u['papel'] === 'admin') erro(403, 'Administradores só podem ser alterados pelo procedimento do sistema.');
  $cliId = $u['cliente_id'];
  if (!$cliId) {
    $cliId = Db::inserir('clientes', ['nome' => $u['nome'], 'telefone' => $u['telefone'], 'email' => $u['email']]);
    Db::exec('UPDATE usuarios SET cliente_id = :c WHERE id = :id', ['c' => $cliId, 'id' => $u['id']]);
  }
  Db::exec("UPDATE usuarios SET papel = 'cliente' WHERE id = :id AND confeitaria_id = @cid", ['id' => $u['id']]);
  auditar('converter_funcionario_cliente', 'usuarios', $u['id'], Req::$corpo['justificativa'] ?? null, ['cliente_id' => $cliId, 'papel_anterior' => $u['papel']]);
  return ['cliente_id' => $cliId];
});

/** Vincula a conta de um funcionário a um cadastro de cliente (a pessoa passa a comprar pela loja também). */
Rotas::post('/equipe/funcionarios/{id}/vincular-cliente', function ($a) {
  exigirPapel('admin');
  $u = usuarioDaEquipe($a['id']);
  $d = validar(['cliente_id' => ['uuidOpc']], Req::$corpo);
  if ($d['cliente_id']) {
    checarReferencias(['cliente_id' => $d['cliente_id']]);
    if (Db::valor('SELECT 1 FROM usuarios WHERE cliente_id = :c AND id <> :u', ['c' => $d['cliente_id'], 'u' => $u['id']])) erro(409, 'Este cliente já está vinculado a outra conta.');
  } else {
    $d['cliente_id'] = Db::inserir('clientes', ['nome' => $u['nome'], 'telefone' => $u['telefone'], 'email' => $u['email']]);
  }
  Db::exec('UPDATE usuarios SET cliente_id = :c WHERE id = :id', ['c' => $d['cliente_id'], 'id' => $u['id']]);
  auditar('vincular_cliente', 'usuarios', $u['id'], null, ['cliente_id' => $d['cliente_id']]);
  return ['cliente_id' => $d['cliente_id']];
});

/**
 * Anonimização (LGPD): remove dados pessoais do cliente e da conta de acesso, mantendo os pedidos e valores
 * (registros fiscais e contábeis) sem identificação.
 */
function anonimizarCliente(string $clienteId, string $justificativa): void {
  $cli = Db::um('SELECT id, anonimizado_em FROM clientes WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $clienteId]);
  if (!$cli) erro(404, 'Cliente não encontrado.');
  if ($cli['anonimizado_em']) erro(409, 'Este cliente já foi anonimizado.');
  $rot = 'Cliente anonimizado #' . strtoupper(substr($clienteId, 0, 6));
  Db::exec("UPDATE clientes SET nome = :n, telefone = NULL, instagram = NULL, email = NULL, cep = NULL, endereco = NULL, numero = NULL, complemento = NULL,
              bairro = NULL, cidade = NULL, regiao = NULL, preferencias = NULL, observacoes = NULL, consentimento_contato = 0, anonimizado_em = UTC_TIMESTAMP()
            WHERE id = :id AND confeitaria_id = @cid", ['id' => $clienteId, 'n' => $rot]);
  Db::exec('UPDATE pedidos SET endereco_entrega = NULL WHERE cliente_id = :c AND confeitaria_id = @cid', ['c' => $clienteId]);
  Db::exec("UPDATE mensagens_atendimento m JOIN atendimentos a ON a.id = m.atendimento_id SET m.texto = '[mensagem removida — LGPD]'
             WHERE a.cliente_id = :c AND a.confeitaria_id = @cid AND m.autor_tipo = 'cliente'", ['c' => $clienteId]);
  $u = Db::um('SELECT id, papel FROM usuarios WHERE cliente_id = :c AND confeitaria_id = @cid', ['c' => $clienteId]);
  if ($u && $u['papel'] === 'cliente') {
    Db::exec("UPDATE usuarios SET nome = :n, email = :e, telefone = NULL, senha_hash = :h, ativo = 0, preferencias = '{}' WHERE id = :id",
      ['id' => $u['id'], 'n' => $rot, 'e' => 'anonimo-' . $u['id'] . '@removido.invalid', 'h' => password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT)]);
    Db::exec('DELETE FROM tokens_recuperacao WHERE usuario_id = :u', ['u' => $u['id']]);
  } elseif ($u) {
    Db::exec('UPDATE usuarios SET cliente_id = NULL WHERE id = :id', ['id' => $u['id']]); // funcionário mantém a conta de equipe
  }
  auditar('anonimizar_cliente', 'clientes', $clienteId, $justificativa);
}
Rotas::post('/equipe/clientes/{id}/anonimizar', function ($a) {
  exigirPapel('admin');
  $d = validar(['justificativa' => T(500, 5, 'informe a justificativa (ex.: pedido de exclusão do titular)')], Req::$corpo);
  anonimizarCliente($a['id'], $d['justificativa']);
  return ['ok' => true];
});
/**
 * "Remover cliente": apaga os dados pessoais (LGPD) e encerra o acesso da conta de cliente na hora.
 * Pedidos e valores continuam nos relatórios, sem identificar a pessoa.
 */
Rotas::del('/equipe/clientes/{id}', function ($a) {
  exigirPapel('admin');
  $u = Db::um('SELECT id, papel FROM usuarios WHERE cliente_id = :c AND confeitaria_id = @cid', ['c' => $a['id']]);
  anonimizarCliente($a['id'], 'Cliente removido pelo administrador');
  if ($u && $u['papel'] === 'cliente') Db::exec('UPDATE usuarios SET removido_em = UTC_TIMESTAMP(), ativo = 0 WHERE id = :id AND confeitaria_id = @cid', ['id' => $u['id']]);
  auditar('remover_cliente', 'clientes', $a['id'], null, ['tinha_conta' => (bool)$u]);
  return ['ok' => true];
});

// ===================================================================== AUDITORIA
Rotas::get('/auditoria', function () {
  exigirPapel('admin');
  $w = ['a.confeitaria_id = @cid'];
  $p = [];
  if (dataValida(Req::q('de'))) { $p['de'] = Req::q('de'); $w[] = dataLocal('a.created_at') . ' >= :de'; }
  if (dataValida(Req::q('ate'))) { $p['ate'] = Req::q('ate'); $w[] = dataLocal('a.created_at') . ' <= :ate'; }
  if (Req::q('usuario_id')) { $p['u'] = Req::q('usuario_id'); $w[] = 'a.usuario_id = :u'; }
  if (Req::q('entidade')) { $p['e'] = Req::q('entidade'); $w[] = 'a.entidade = :e'; }
  return Db::todos('SELECT a.*, u.nome AS usuario_nome FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario_id
                     WHERE ' . implode(' AND ', $w) . ' ORDER BY a.created_at DESC LIMIT 1000', $p);
});

// ===================================================================== PONTO
function registrosPonto(string $uid, string $de, string $ate, bool $incluirAnulados = false): array {
  return Db::todos('SELECT r.*, c.nome AS corrigido_por_nome FROM registros_ponto r LEFT JOIN usuarios c ON c.id = r.corrigido_por
                     WHERE r.confeitaria_id = @cid AND r.usuario_id = :u AND r.data BETWEEN :de AND :ate' . ($incluirAnulados ? '' : ' AND r.anulado = 0') . '
                     ORDER BY r.registrado_em, r.created_at', ['u' => $uid, 'de' => $de, 'ate' => $ate]);
}
function proximosTiposPonto(array $registrosDoDia): array {
  $ult = $registrosDoDia ? end($registrosDoDia)['tipo'] : '';
  return SEQUENCIA_PONTO[$ult];
}

Rotas::post('/ponto/registrar', function () {
  exigirPapel('admin', 'operador');
  $d = validar(['tipo' => ['enum', 'valores' => TIPOS_PONTO]], Req::$corpo);
  Db::q('SELECT id FROM usuarios WHERE id = @uid FOR UPDATE'); // serializa marcações do mesmo usuário
  $hoje = hojeSP();
  $doDia = registrosPonto(Ctx::$uid, $hoje, $hoje);
  if (!in_array($d['tipo'], proximosTiposPonto($doDia), true)) {
    erro(409, 'Marcação fora de ordem. Próxima marcação esperada: ' . implode(' ou ', array_map(fn($t) => str_replace('_', ' ', $t), proximosTiposPonto($doDia))) . '.');
  }
  if ($doDia && (time() - utcParaLocal(end($doDia)['registrado_em'])->getTimestamp()) < 60) erro(409, 'Marcação repetida: aguarde um minuto entre marcações.');
  // O horário é sempre o do servidor: o funcionário não informa nem altera o horário
  $id = Db::inserir('registros_ponto', ['usuario_id' => Ctx::$uid, 'tipo' => $d['tipo'], 'registrado_em' => agoraUTC(), 'data' => $hoje,
    'origem' => 'funcionario', 'ip' => $_SERVER['REMOTE_ADDR'] ?? null]);
  criado();
  return Db::um('SELECT * FROM registros_ponto WHERE id = :id', ['id' => $id]);
});

Rotas::get('/ponto/hoje', function () {
  exigirPapel('admin', 'operador');
  $hoje = hojeSP();
  $r = registrosPonto(Ctx::$uid, $hoje, $hoje);
  return ['data' => $hoje, 'registros' => $r, 'proximos' => proximosTiposPonto($r), 'minutos_trabalhados' => minutosTrabalhados($r, true)];
});

/** Soma os períodos trabalhados do dia (entrada/retorno até saída de intervalo/saída). */
function minutosTrabalhados(array $regs, bool $ateAgora = false): int {
  $total = 0; $inicio = null;
  foreach ($regs as $r) {
    $t = utcParaLocal($r['registrado_em'])->getTimestamp();
    if (in_array($r['tipo'], ['entrada', 'retorno_intervalo'], true)) $inicio = $t;
    elseif ($inicio !== null) { $total += intdiv($t - $inicio, 60); $inicio = null; }
  }
  if ($inicio !== null && $ateAgora) $total += intdiv(time() - $inicio, 60);
  return max(0, $total);
}

/** Espelho de ponto e banco de horas de um período. */
function bancoHoras(string $uid, string $de, string $ate): array {
  $pf = Db::um('SELECT * FROM perfis_funcionario WHERE usuario_id = :u AND confeitaria_id = @cid', ['u' => $uid]);
  $jornada = (int)($pf['jornada_diaria_min'] ?? 480);
  $diasTrab = array_map('intval', explode(',', $pf['dias_trabalho'] ?? '1,2,3,4,5'));
  $inicioContagem = $pf['data_admissao'] ?? substr((string)($pf['created_at'] ?? Db::valor('SELECT created_at FROM usuarios WHERE id = :u', ['u' => $uid])), 0, 10);
  $hoje = hojeSP();
  $regs = registrosPonto($uid, $de, $ate);
  $porDia = [];
  foreach ($regs as $r) $porDia[$r['data']][] = $r;
  $folgas = [];
  foreach (Db::todos('SELECT data FROM excecoes_funcionamento WHERE confeitaria_id = @cid AND fechado = 1 AND data BETWEEN :de AND :ate', ['de' => $de, 'ate' => $ate]) as $e) $folgas[$e['data']] = true;
  $ajustes = Db::todos('SELECT a.*, u.nome AS admin_nome FROM ajustes_banco_horas a LEFT JOIN usuarios u ON u.id = a.admin_id
                         WHERE a.confeitaria_id = @cid AND a.usuario_id = :u AND a.data BETWEEN :de AND :ate ORDER BY a.data, a.created_at', ['u' => $uid, 'de' => $de, 'ate' => $ate]);
  $dias = [];
  $tot = ['trabalhado' => 0, 'previsto' => 0, 'extras' => 0, 'atrasos' => 0, 'faltas' => 0, 'saldo' => 0, 'ajustes' => array_sum(array_column($ajustes, 'minutos'))];
  for ($d = $de; $d <= $ate && $d <= $hoje; $d = addDias($d, 1)) {
    $r = $porDia[$d] ?? [];
    $fechouDia = $r && end($r)['tipo'] === 'saida';
    $emAndamento = $d === $hoje && !$fechouDia;
    $previsto = ($d >= $inicioContagem && in_array(diaSemana($d), $diasTrab, true) && !isset($folgas[$d])) ? $jornada : 0;
    $trab = minutosTrabalhados($r, $emAndamento);
    $atraso = 0;
    if ($r && $previsto && !empty($pf['hora_entrada'])) {
      $ent = utcParaLocal($r[0]['registrado_em']);
      $esperado = new DateTimeImmutable($d . ' ' . $pf['hora_entrada'], tzLocal());
      $min = intdiv($ent->getTimestamp() - $esperado->getTimestamp(), 60);
      if ($min > (int)$pf['tolerancia_min']) $atraso = $min;
    }
    $falta = $previsto > 0 && !$r && $d < $hoje;
    // O dia de hoje só entra no saldo depois da saída
    $saldo = $emAndamento ? 0 : $trab - $previsto;
    $dias[] = ['data' => $d, 'registros' => $r, 'trabalhado' => $trab, 'previsto' => $previsto, 'extras' => $emAndamento ? 0 : max(0, $trab - $previsto),
      'atraso' => $atraso, 'falta' => $falta, 'saldo' => $saldo, 'em_andamento' => $emAndamento, 'folga' => isset($folgas[$d])];
    $tot['trabalhado'] += $trab;
    if (!$emAndamento) { $tot['previsto'] += $previsto; $tot['extras'] += max(0, $trab - $previsto); $tot['saldo'] += $saldo; }
    $tot['atrasos'] += $atraso;
    $tot['faltas'] += $falta ? 1 : 0;
  }
  $tot['saldo'] += $tot['ajustes'];
  return ['usuario_id' => $uid, 'de' => $de, 'ate' => $ate, 'perfil' => $pf, 'dias' => array_reverse($dias), 'ajustes' => $ajustes, 'totais' => $tot];
}

Rotas::get('/ponto/espelho', function () {
  exigirPapel('admin', 'operador');
  $uid = alvoUsuario(Req::q('usuario_id'));
  [$de, $ate] = periodo();
  $r = bancoHoras($uid, $de, $ate);
  if (Ctx::$papel === 'admin') $r['anulados'] = Db::todos('SELECT * FROM registros_ponto WHERE confeitaria_id = @cid AND usuario_id = :u AND anulado = 1 AND data BETWEEN :de AND :ate ORDER BY registrado_em', ['u' => $uid, 'de' => $de, 'ate' => $ate]);
  return $r;
});

/** Saldo acumulado desde a admissão (somente leitura para o funcionário). */
function saldoBancoHoras(string $uid): int {
  $pf = Db::um('SELECT data_admissao, created_at FROM perfis_funcionario WHERE usuario_id = :u AND confeitaria_id = @cid', ['u' => $uid]);
  $inicio = $pf['data_admissao'] ?? ($pf ? substr($pf['created_at'], 0, 10) : hojeSP());
  $primeiro = Db::valor('SELECT min(data) FROM registros_ponto WHERE confeitaria_id = @cid AND usuario_id = :u AND anulado = 0', ['u' => $uid]);
  $primeiroAj = Db::valor('SELECT min(data) FROM ajustes_banco_horas WHERE confeitaria_id = @cid AND usuario_id = :u', ['u' => $uid]);
  $de = min(array_filter([$inicio, $primeiro, $primeiroAj])) ?: hojeSP();
  if (diasEntre($de, hojeSP()) > 3660) $de = addDias(hojeSP(), -3660);
  return bancoHoras($uid, $de, hojeSP())['totais']['saldo'];
}
Rotas::get('/banco-horas/saldo', function () {
  exigirPapel('admin', 'operador');
  $uid = alvoUsuario(Req::q('usuario_id'));
  return ['usuario_id' => $uid, 'saldo_minutos' => saldoBancoHoras($uid)];
});

/** Correção de ponto pelo administrador: o registro original é anulado (nunca apagado) e um novo é criado. */
Rotas::post('/ponto/correcoes', function () {
  exigirPapel('admin');
  $d = validar([
    'usuario_id' => ['uuid'], 'registro_id' => UUIDO, 'acao' => ['enum', 'valores' => ['incluir', 'substituir', 'anular']],
    'tipo' => ['enum', 'valores' => TIPOS_PONTO, 'opcional' => true], 'data' => ['data', 'opcional' => true], 'hora' => ['hora', 'opcional' => true],
    'justificativa' => T(500, 5, 'informe a justificativa da correção'),
  ], Req::$corpo);
  usuarioDaEquipe($d['usuario_id']);
  $orig = null;
  if ($d['acao'] !== 'incluir') {
    $orig = Db::um('SELECT * FROM registros_ponto WHERE id = :id AND confeitaria_id = @cid AND usuario_id = :u AND anulado = 0 FOR UPDATE', ['id' => $d['registro_id'], 'u' => $d['usuario_id']]);
    if (!$orig) erro(404, 'Registro de ponto não encontrado (ou já anulado).');
    Db::exec('UPDATE registros_ponto SET anulado = 1, corrigido_por = @uid, justificativa = :j WHERE id = :id', ['id' => $orig['id'], 'j' => $d['justificativa']]);
  }
  $novo = null;
  if ($d['acao'] !== 'anular') {
    if (empty($d['tipo']) || empty($d['data']) || empty($d['hora'])) erro(400, 'Dados inválidos. Informe tipo, data e hora da marcação.');
    if ($d['data'] > hojeSP()) erro(400, 'Não é possível registrar ponto em data futura.');
    $novo = Db::inserir('registros_ponto', ['usuario_id' => $d['usuario_id'], 'tipo' => $d['tipo'], 'registrado_em' => localParaUtc($d['data'], $d['hora']),
      'data' => $d['data'], 'origem' => 'correcao_admin', 'substitui_id' => $orig['id'] ?? null, 'corrigido_por' => Ctx::$uid, 'justificativa' => $d['justificativa']]);
  }
  auditar('corrigir_ponto', 'registros_ponto', $novo ?? $orig['id'], $d['justificativa'], ['acao' => $d['acao'], 'original' => $orig, 'novo' => $novo ? ['tipo' => $d['tipo'], 'data' => $d['data'], 'hora' => $d['hora']] : null]);
  criado();
  return ['id' => $novo, 'anulado' => $orig['id'] ?? null];
});

Rotas::post('/banco-horas/ajustes', function () {
  exigirPapel('admin');
  $d = validar(['usuario_id' => ['uuid'], 'data' => DATA, 'minutos' => ['inteiro', 'min' => -100000, 'max' => 100000], 'justificativa' => T(500, 5, 'informe a justificativa do ajuste')], Req::$corpo);
  if ($d['minutos'] === 0) erro(400, 'Dados inválidos. minutos: informe um valor diferente de zero');
  usuarioDaEquipe($d['usuario_id']);
  $id = Db::inserir('ajustes_banco_horas', $d + ['admin_id' => Ctx::$uid]);
  auditar('ajustar_banco_horas', 'ajustes_banco_horas', $id, $d['justificativa'], $d);
  criado();
  return ['id' => $id];
});

// ===================================================================== RECADOS E MENSAGENS INTERNAS
Rotas::get('/recados', function () {
  exigirPapel('admin', 'operador', 'visualizador');
  $tipo = in_array(Req::q('tipo'), ['aviso', 'mensagem'], true) ? Req::q('tipo') : 'aviso';
  if (Ctx::$papel === 'admin') {
    return Db::todos("SELECT r.*, a.nome AS autor_nome, d.nome AS destinatario_nome,
                             (SELECT count(*) FROM recados_lidos l WHERE l.recado_id = r.id) AS leituras,
                             EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid) AS lido
                        FROM recados r LEFT JOIN usuarios a ON a.id = r.autor_id LEFT JOIN usuarios d ON d.id = r.destinatario_id
                       WHERE r.confeitaria_id = @cid AND r.tipo = :t ORDER BY r.created_at DESC LIMIT 500", ['t' => $tipo]);
  }
  return Db::todos("SELECT r.id, r.tipo, r.titulo, r.texto, r.importante, r.created_at, r.destinatario_id, a.nome AS autor_nome,
                           EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid) AS lido
                      FROM recados r LEFT JOIN usuarios a ON a.id = r.autor_id
                     WHERE r.confeitaria_id = @cid AND r.tipo = :t AND r.publico = 'equipe' AND (r.destinatario_id IS NULL OR r.destinatario_id = @uid)
                     ORDER BY r.created_at DESC LIMIT 500", ['t' => $tipo]);
});
Rotas::get('/recados/nao-lidos', function () {
  exigirPapel('admin', 'operador', 'visualizador');
  $r = Db::todos("SELECT r.tipo, count(*) n FROM recados r
                   WHERE r.confeitaria_id = @cid AND r.publico = 'equipe' AND (r.destinatario_id IS NULL OR r.destinatario_id = @uid)
                     AND (r.autor_id IS NULL OR r.autor_id <> @uid)
                     AND NOT EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid) GROUP BY r.tipo");
  $out = ['aviso' => 0, 'mensagem' => 0];
  foreach ($r as $x) $out[$x['tipo']] = $x['n'];
  return $out;
});
Rotas::post('/recados', function () {
  exigirPapel('admin'); // somente o administrador envia
  $d = validar(['tipo' => ['enum', 'valores' => ['aviso', 'mensagem'], 'padrao' => 'aviso'], 'destinatario_id' => UUIDO,
    'publico' => ['enum', 'valores' => ['equipe', 'clientes'], 'padrao' => 'equipe'],
    'titulo' => ['textoOpc', 'max' => 160], 'texto' => T(5000, 1, 'escreva a mensagem'), 'importante' => ['bool', 'padrao' => false]], Req::$corpo);
  if ($d['destinatario_id']) {
    $u = usuarioDaEquipe($d['destinatario_id']);
    if (!$u['ativo']) erro(400, 'Este usuário não está ativo.');
    $d['publico'] = $u['papel'] === 'cliente' ? 'clientes' : 'equipe'; // definido pelo perfil real do destinatário
  }
  $id = Db::inserir('recados', $d + ['autor_id' => Ctx::$uid]);
  auditar('enviar_recado', 'recado', $id, null, ['tipo' => $d['tipo'], 'publico' => $d['publico'], 'destinatario_id' => $d['destinatario_id'], 'titulo' => $d['titulo']]);
  criado();
  return ['id' => $id];
});
Rotas::post('/recados/{id}/lido', function ($a) {
  exigirPapel('admin', 'operador', 'visualizador');
  if (!Db::valor("SELECT 1 FROM recados WHERE id = :id AND confeitaria_id = @cid AND ((publico = 'equipe' AND (destinatario_id IS NULL OR destinatario_id = @uid)) OR @papel = 'admin')", ['id' => $a['id']])) erro(404, 'Recado não encontrado.');
  Db::exec('INSERT IGNORE INTO recados_lidos (recado_id, usuario_id) VALUES (:r, @uid)', ['r' => $a['id']]);
  return ['ok' => true];
});
/** Apagar avisos e mensagens: somente o administrador (para todos), com confirmação na tela e registro na auditoria. */
Rotas::del('/recados/{id}', function ($a) {
  exigirPapel('admin');
  $r = Db::um('SELECT id, tipo, publico, titulo, texto FROM recados WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$r) erro(404, 'Recado não encontrado.');
  Db::exec('DELETE FROM recados WHERE id = :id AND confeitaria_id = @cid', ['id' => $r['id']]);
  auditar('excluir', 'recado', $r['id'], null, ['tipo' => $r['tipo'], 'publico' => $r['publico'], 'titulo' => $r['titulo'], 'texto' => mb_substr((string)$r['texto'], 0, 200)]);
  return ['ok' => true];
});

// ===================================================================== METAS DE VENDAS (diárias e mensais, individuais e coletivas)
registrarRecurso('/metas-vendas', [
  'tabela' => 'metas_vendas',
  'select' => 'SELECT t.*, u.nome AS usuario_nome FROM metas_vendas t LEFT JOIN usuarios u ON u.id = t.usuario_id',
  'esquema' => ['usuario_id' => UUIDO, 'periodo' => ['enum', 'valores' => ['diaria', 'mensal']], 'valor' => ['dinheiro', 'positivo' => true], 'ativo' => ['bool', 'padrao' => true]],
  'ler' => ['admin'], 'escrever' => ['admin'], 'ordem' => 't.periodo, t.usuario_id IS NOT NULL, u.nome', 'filtros' => ['periodo', 'usuario_id'],
  'depoisSalvar' => fn($row, $ant) => auditar($ant ? 'alterar_meta_venda' : 'criar_meta_venda', 'metas_vendas', $row['id'], null, ['valor' => $row['valor'], 'periodo' => $row['periodo']]),
]);

function vendasDoPeriodo(?string $uid, string $de, string $ate): array {
  $p = ['de' => $de, 'ate' => $ate];
  $w = "confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de AND :ate";
  if ($uid) { $w .= ' AND vendedor_id = :u'; $p['u'] = $uid; }
  $r = Db::um("SELECT count(*) AS qtd, COALESCE(sum(total),0) AS total FROM pedidos WHERE $w", $p);
  return ['quantidade' => (int)$r['qtd'], 'total' => n($r['total'])];
}

/** Progresso das metas: o funcionário vê as próprias e as coletivas (somente leitura). */
function progressoMetasVendas(?string $somenteUsuario): array {
  $hoje = hojeSP();
  $w = 'm.confeitaria_id = @cid AND m.ativo = 1';
  $p = [];
  if ($somenteUsuario) { $w .= ' AND (m.usuario_id IS NULL OR m.usuario_id = :u)'; $p['u'] = $somenteUsuario; }
  $out = [];
  foreach (Db::todos("SELECT m.*, u.nome AS usuario_nome FROM metas_vendas m LEFT JOIN usuarios u ON u.id = m.usuario_id WHERE $w ORDER BY m.periodo, m.usuario_id IS NOT NULL", $p) as $m) {
    $de = $m['periodo'] === 'diaria' ? $hoje : inicioMes($hoje);
    $v = vendasDoPeriodo($m['usuario_id'], $de, $hoje);
    $out[] = $m + ['realizado' => $v['total'], 'vendas' => $v['quantidade'], 'percentual' => $m['valor'] > 0 ? $v['total'] / $m['valor'] : 0, 'de' => $de, 'ate' => $hoje,
      'coletiva' => $m['usuario_id'] === null];
  }
  return $out;
}
Rotas::get('/metas-vendas-progresso', function () {
  exigirPapel('admin', 'operador');
  return progressoMetasVendas(Ctx::$papel === 'admin' ? null : Ctx::$uid);
});

// ===================================================================== PAINEL DO FUNCIONÁRIO
Rotas::get('/painel/funcionario', function () {
  exigirPapel('admin', 'operador');
  $hoje = hojeSP();
  $regs = registrosPonto(Ctx::$uid, $hoje, $hoje);
  $pend = Db::todos("SELECT status, count(*) n FROM pedidos WHERE confeitaria_id = @cid AND status IN ('" . implode("','", STATUS_ABERTOS) . "') GROUP BY status");
  $estoque = Db::todos("SELECT id, nome, estoque_pronto, estoque_minimo FROM produtos WHERE confeitaria_id = @cid AND status = 'ativo'
                          AND (estoque_pronto <= 0 OR estoque_pronto < estoque_minimo) ORDER BY estoque_pronto, nome LIMIT 20");
  $ingr = (int)Db::valor('SELECT count(*) FROM ingredientes WHERE confeitaria_id = @cid AND ativo = 1 AND quantidade_minima > 0 AND quantidade_atual < quantidade_minima');
  $recados = Db::todos("SELECT r.id, r.tipo, r.titulo, r.texto, r.importante, r.created_at, a.nome AS autor_nome FROM recados r LEFT JOIN usuarios a ON a.id = r.autor_id
                         WHERE r.confeitaria_id = @cid AND r.publico = 'equipe' AND (r.destinatario_id IS NULL OR r.destinatario_id = @uid)
                           AND NOT EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid)
                         ORDER BY r.importante DESC, r.created_at DESC LIMIT 10");
  return [
    'usuario' => ['nome' => Ctx::$usuario['nome'], 'papel' => Ctx::$papel],
    'agora' => gmdate('c'), 'data' => $hoje,
    'ponto' => ['registros' => $regs, 'proximos' => proximosTiposPonto($regs), 'minutos_trabalhados' => minutosTrabalhados($regs, true)],
    'vendas_dia' => vendasDoPeriodo(Ctx::$uid, $hoje, $hoje),
    'vendas_mes' => vendasDoPeriodo(Ctx::$uid, inicioMes($hoje), $hoje),
    'pedidos_pendentes' => ['total' => array_sum(array_column($pend, 'n')), 'por_status' => $pend],
    'metas' => progressoMetasVendas(Ctx::$uid),
    'alertas_estoque' => ['produtos' => $estoque, 'ingredientes_abaixo_minimo' => $ingr],
    'recados_nao_lidos' => $recados,
    'saldo_banco_horas' => saldoBancoHoras(Ctx::$uid),
    'permissoes' => Ctx::$papel === 'admin' ? null : permissoesFuncionario(),
  ];
});

// ===================================================================== ACOMPANHAMENTO DA EQUIPE (administrador)
Rotas::get('/equipe/acompanhamento', function () {
  exigirPapel('admin');
  [$de, $ate] = periodo();
  $out = [];
  foreach (Db::todos("SELECT id, nome, papel, ativo, ultimo_acesso FROM usuarios WHERE confeitaria_id = @cid AND papel IN ('operador','admin') ORDER BY ativo DESC, nome") as $u) {
    $v = vendasDoPeriodo($u['id'], $de, $ate);
    $bh = bancoHoras($u['id'], $de, $ate)['totais'];
    $out[] = $u + [
      'vendas' => $v['quantidade'], 'total_vendido' => $v['total'],
      'cancelamentos' => (int)Db::valor('SELECT count(*) FROM cancelamentos WHERE confeitaria_id = @cid AND usuario_id = :u AND ' . dataLocal('created_at') . ' BETWEEN :de AND :ate', ['u' => $u['id'], 'de' => $de, 'ate' => $ate]),
      'pedidos_movimentados' => (int)Db::valor('SELECT count(DISTINCT pedido_id) FROM historico_pedidos WHERE confeitaria_id = @cid AND usuario_id = :u AND ' . dataLocal('data') . ' BETWEEN :de AND :ate', ['u' => $u['id'], 'de' => $de, 'ate' => $ate]),
      'minutos_trabalhados' => $bh['trabalhado'], 'faltas' => $bh['faltas'], 'atrasos_min' => $bh['atrasos'], 'extras_min' => $bh['extras'], 'saldo_periodo_min' => $bh['saldo'],
      'acoes_registradas' => (int)Db::valor('SELECT count(*) FROM auditoria WHERE confeitaria_id = @cid AND usuario_id = :u AND ' . dataLocal('created_at') . ' BETWEEN :de AND :ate', ['u' => $u['id'], 'de' => $de, 'ate' => $ate]),
    ];
  }
  return ['de' => $de, 'ate' => $ate, 'equipe' => $out, 'metas' => progressoMetasVendas(null)];
});
