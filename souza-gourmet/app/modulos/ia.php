<?php
/**
 * API da Central de Inteligência Artificial (somente administradores; dados técnicos da plataforma inteira
 * — testes, erros, monitoramento, correções — só para o administrador da plataforma).
 */
declare(strict_types=1);

function iaEscoposVisiveis(): array { return iaAdminPlataforma() ? [Ctx::$cid, IA_PLATAFORMA] : [Ctx::$cid]; }
function iaJson(mixed $v): mixed { return is_string($v) ? (json_decode($v, true) ?? $v) : $v; }

Rotas::get('/ia/painel', function () {
  exigirPapel('admin');
  $cid = Ctx::$cid;
  $plat = iaAdminPlataforma();
  $servico = iaServico();
  $ag = [];
  foreach (iaEquipe() as $k => $def) {
    $cfg = iaConfig($cid, $k);
    $esc = $cfg['escopo'];
    $filtroConf = $esc === IA_PLATAFORMA ? '' : ' AND confeitaria_id = :c';
    $p = $esc === IA_PLATAFORMA ? ['a' => $k] : ['a' => $k, 'c' => $cid];
    $cont = Db::um("SELECT SUM(status IN ('pendente','em_execucao')) execucao, SUM(status = 'concluida' AND concluido_em > UTC_TIMESTAMP() - INTERVAL 30 DAY) concluidas,
        SUM(status IN ('falhou','reprovada') AND concluido_em > UTC_TIMESTAMP() - INTERVAL 30 DAY) problemas, SUM(status = 'aguardando_auditoria') em_revisao
        FROM ia_tarefas WHERE agente = :a" . $filtroConf, $p) ?? [];
    $atual = Db::um("SELECT titulo, iniciado_em FROM ia_tarefas WHERE agente = :a AND status = 'em_execucao'" . $filtroConf . ' ORDER BY iniciado_em DESC LIMIT 1', $p);
    $ult = Db::um('SELECT acao, detalhes, criado_em FROM ia_atividades WHERE agente = :a AND confeitaria_id IN (:c1, :c2) ORDER BY id DESC LIMIT 1', ['a' => $k, 'c1' => $esc, 'c2' => $cid]);
    $status = !$cfg['ativo'] ? 'suspensa' : (!$servico['online'] ? 'servico_parado' : ($atual ? 'trabalhando' : ($cfg['limitado'] ? 'limitada' : 'disponivel')));
    $ag[] = ['agente' => $k, 'nome' => $def['nome'], 'titulo' => $def['titulo'], 'funcao' => $def['funcao'], 'escopo' => $def['escopo'], 'cor' => $def['cor'],
      'modos' => $def['modos'] ?? null, 'config' => $cfg, 'status' => $status, 'tarefa_atual' => $atual, 'ultima_acao' => $ult,
      'em_execucao' => (int)($cont['execucao'] ?? 0), 'concluidas_30d' => (int)($cont['concluidas'] ?? 0), 'problemas_30d' => (int)($cont['problemas'] ?? 0), 'em_revisao' => (int)($cont['em_revisao'] ?? 0),
      'pode_configurar' => $def['escopo'] !== 'plataforma' || $plat,
      'custo_mes_usd' => (float)Db::valor('SELECT COALESCE(SUM(custo_usd),0) FROM ia_uso WHERE agente = :a AND confeitaria_id = :c AND criado_em >= :d', ['a' => $k, 'c' => $esc, 'd' => gmdate('Y-m-01')])];
  }
  $orc = (float)(Db::valor("SELECT orcamento_mensal_usd FROM ia_agentes WHERE confeitaria_id = :c AND agente = 'gerente'", ['c' => $cid]) ?? IA::orcamentoPadrao());
  return ['ia' => IA::situacao(), 'servico' => $servico, 'agentes' => $ag, 'proibicoes' => IA_PROIBICOES, 'admin_plataforma' => $plat,
    'custo' => ['mes_usd' => round(IA::gastoMes($cid), 4), 'plataforma_mes_usd' => $plat ? round(IA::gastoMes(IA_PLATAFORMA), 4) : null, 'orcamento_mensal_usd' => $orc],
    'pendencias' => ['rascunhos' => (int)Db::valor("SELECT count(*) FROM ia_rascunhos_atendimento WHERE confeitaria_id = @cid AND status IN ('pendente','bloqueado','escalado') AND decidido_em IS NULL"),
      'correcoes' => $plat ? (int)Db::valor("SELECT count(*) FROM ia_correcoes WHERE status = 'aguardando_admin'") : 0,
      'erros_abertos' => $plat ? (int)Db::valor("SELECT count(*) FROM ia_erros WHERE status IN ('novo','reaberto','em_analise')") : 0],
    'canais' => [['canal' => 'Chat da loja online', 'situacao' => 'integrado'], ['canal' => 'WhatsApp', 'situacao' => 'nao_configurado', 'requisito' => 'WhatsApp Business Platform (Cloud API) da Meta: conta verificada, número aprovado, token e webhook.'],
      ['canal' => 'Instagram', 'situacao' => 'nao_configurado', 'requisito' => 'Instagram Messaging API (Meta): conta profissional ligada a página do Facebook, app aprovado e token.']]];
});

Rotas::put('/ia/agentes/{agente}', function ($a) {
  exigirPapel('admin');
  $def = iaEquipe()[$a['agente']] ?? erro(404, 'IA desconhecida.');
  if ($def['escopo'] === 'plataforma' && !iaAdminPlataforma()) erro(403, 'Esta IA cuida do sistema inteiro: só o administrador da plataforma a configura.');
  $c = Req::$corpo;
  $esc = iaEscopo($a['agente'], Ctx::$cid);
  iaGarantirConfig(Ctx::$cid, $a['agente']);
  $atual = iaConfig(Ctx::$cid, $a['agente']);
  $perms = [];
  foreach ($atual['permissoes'] as $k => $p) $perms[$k] = array_key_exists($k, (array)($c['permissoes'] ?? [])) ? (bool)$c['permissoes'][$k] : $p['ativa'];
  $modo = $c['modo'] ?? $atual['modo'];
  if (isset($def['modos']) && !isset($def['modos'][$modo])) erro(400, 'Dados inválidos. modo: valor inválido');
  $modelo = $c['modelo'] ?? $atual['modelo'];
  if ($modelo !== null && $modelo !== '' && !isset(IA_PRECOS[$modelo])) erro(400, 'Dados inválidos. modelo: use ' . implode(', ', array_keys(IA_PRECOS)));
  $esforco = $c['esforco'] ?? $atual['esforco'];
  if ($esforco !== null && $esforco !== '' && !in_array($esforco, ['low', 'medium', 'high'], true)) erro(400, 'Dados inválidos. esforco: low, medium ou high');
  $orc = array_key_exists('orcamento_mensal_usd', $c) ? $c['orcamento_mensal_usd'] : $atual['orcamento_mensal_usd'];
  if ($orc !== null && (!is_numeric($orc) || $orc < 0 || $orc > 10000)) erro(400, 'Dados inválidos. orcamento_mensal_usd: entre 0 e 10000');
  Db::exec('UPDATE ia_agentes SET ativo = :at, limitado = :l, modo = :m, permissoes = :p, modelo = :mo, esforco = :e, orcamento_mensal_usd = :o, atualizado_em = UTC_TIMESTAMP(), atualizado_por = :u WHERE confeitaria_id = :c AND agente = :a', [
    'at' => array_key_exists('ativo', $c) ? (bool)$c['ativo'] : $atual['ativo'], 'l' => array_key_exists('limitado', $c) ? (bool)$c['limitado'] : $atual['limitado'], 'm' => $modo,
    'p' => json_encode($perms), 'mo' => $modelo ?: null, 'e' => $esforco ?: null, 'o' => $orc === null || $orc === '' ? null : (float)$orc, 'u' => Ctx::$uid, 'c' => $esc, 'a' => $a['agente']]);
  auditar('configurar_ia', 'ia_agentes', null, null, ['agente' => $a['agente'], 'ativo' => $c['ativo'] ?? null, 'limitado' => $c['limitado'] ?? null, 'modo' => $modo, 'permissoes' => $perms]);
  iaLog(Ctx::$cid, $a['agente'], 'configurada_pelo_administrador', 'Ativa: ' . json_encode($c['ativo'] ?? $atual['ativo']) . ', limitada: ' . json_encode($c['limitado'] ?? $atual['limitado']) . ($modo ? ", modo: $modo" : ''), null, true);
  return iaConfig(Ctx::$cid, $a['agente']);
});

Rotas::get('/ia/agentes/{agente}/historico', function ($a) {
  exigirPapel('admin');
  $def = iaEquipe()[$a['agente']] ?? erro(404, 'IA desconhecida.');
  $esc = iaEscopo($a['agente'], Ctx::$cid);
  if ($esc === IA_PLATAFORMA && !iaAdminPlataforma()) return ['atividades' => [], 'tarefas' => [], 'restrito' => true];
  $so = Req::q('decisoes') ? ' AND decisao = 1' : '';
  return [
    'atividades' => Db::todos("SELECT acao, detalhes, decisao, tarefa_id, criado_em FROM ia_atividades WHERE agente = :a AND confeitaria_id = :c$so ORDER BY id DESC LIMIT 200", ['a' => $a['agente'], 'c' => $esc]),
    'tarefas' => Db::todos('SELECT id, tipo, titulo, status, resumo, parecer, revisada_por, origem, criado_em, concluido_em FROM ia_tarefas WHERE agente = :a AND confeitaria_id = :c ORDER BY criado_em DESC LIMIT 100', ['a' => $a['agente'], 'c' => $esc]),
    'uso' => Db::todos("SELECT DATE(criado_em) dia, SUM(tokens_entrada) entrada, SUM(tokens_saida) saida, SUM(custo_usd) custo, count(*) chamadas, SUM(sucesso = 0) falhas FROM ia_uso WHERE agente = :a AND confeitaria_id = :c AND criado_em > UTC_TIMESTAMP() - INTERVAL 30 DAY GROUP BY DATE(criado_em) ORDER BY dia", ['a' => $a['agente'], 'c' => $esc]),
  ];
});

Rotas::get('/ia/tarefas', function () {
  exigirPapel('admin');
  $esc = iaEscoposVisiveis();
  $w = 'confeitaria_id IN (' . implode(',', array_map(fn($i) => ":e$i", array_keys($esc))) . ')';
  $p = []; foreach ($esc as $i => $e) $p["e$i"] = $e;
  // Tarefas da plataforma pedidas por esta confeitaria também aparecem para ela (só o resumo)
  if (!iaAdminPlataforma()) { $w = "($w OR (confeitaria_id = '*' AND dados LIKE :minha))"; $p['minha'] = '%"confeitaria":"' . Ctx::$cid . '"%'; }
  if ($ag = Req::q('agente')) { $w .= ' AND agente = :ag'; $p['ag'] = $ag; }
  if ($st = Req::q('status')) { $w .= ' AND status = :st'; $p['st'] = $st; }
  return Db::todos("SELECT id, confeitaria_id, agente, origem, tipo, titulo, prioridade, status, resumo, parecer, revisada_por, pai_id, criado_em, iniciado_em, concluido_em FROM ia_tarefas WHERE $w ORDER BY criado_em DESC LIMIT 200", $p);
});

Rotas::get('/ia/tarefas/{id}', function ($a) {
  exigirPapel('admin');
  $t = Db::um('SELECT * FROM ia_tarefas WHERE id = :id', ['id' => $a['id']]) ?? erro(404, 'Tarefa não encontrada.');
  $minha = $t['confeitaria_id'] === Ctx::$cid || ((iaArr($t['dados'])['confeitaria'] ?? null) === Ctx::$cid);
  if (!$minha && !iaAdminPlataforma()) erro(404, 'Tarefa não encontrada.');
  $t['dados'] = iaJson($t['dados']); $t['resultado'] = iaJson($t['resultado']);
  if ($t['confeitaria_id'] === IA_PLATAFORMA && !iaAdminPlataforma()) unset($t['resultado']['testes'], $t['resultado']['erros_abertos'], $t['resultado']['erro'], $t['resultado']['arquivos_relacionados']);
  $t['filhas'] = Db::todos('SELECT id, agente, titulo, status, resumo FROM ia_tarefas WHERE pai_id = :p', ['p' => $a['id']]);
  return $t;
});

/** Executar agora uma ação do catálogo (botões da central). */
Rotas::post('/ia/tarefas', function () {
  exigirPapel('admin');
  $d = validar(['agente' => ['enum', 'valores' => array_keys(iaEquipe())], 'tipo' => T(40)], Req::$corpo);
  if (iaEquipe()[$d['agente']]['escopo'] === 'plataforma' && !iaAdminPlataforma() && $d['tipo'] !== 'suite_completa' && $d['tipo'] !== 'verificar_modulos') erro(403, 'Somente o administrador da plataforma.');
  if (in_array($d['tipo'], ['responder', 'revisar', 'supervisao', 'comando', 'ocorrencia', 'consolidar', 'analisar_erro'], true)) erro(400, 'Este tipo de tarefa é criado pelo próprio sistema.');
  $dados = [];
  foreach (['de', 'ate'] as $k) if (dataValida(Req::$corpo[$k] ?? null)) $dados[$k] = Req::$corpo[$k];
  try { $id = iaTarefa(Ctx::$cid, $d['agente'], $d['tipo'], (string)(Req::$corpo['titulo'] ?? 'Solicitada pelo administrador'), $dados, 'admin', 2, null, Ctx::$uid); }
  catch (InvalidArgumentException $e) { erro(400, $e->getMessage()); }
  auditar('ia_tarefa_manual', 'ia_tarefas', $id, null, $d);
  criado();
  return ['id' => $id];
});

Rotas::get('/ia/comunicacao', function () {
  exigirPapel('admin');
  $esc = iaEscoposVisiveis();
  $depois = (int)(Req::q('depois') ?? 0);
  return Db::todos('SELECT id, confeitaria_id, de_agente, para_agente, tipo, conteudo, tarefa_id, criado_em FROM ia_mensagens WHERE confeitaria_id IN (:a, :b) AND id > :d ORDER BY id DESC LIMIT 150',
    ['a' => $esc[0], 'b' => $esc[1] ?? $esc[0], 'd' => $depois]);
});

Rotas::get('/ia/chat', function () {
  exigirPapel('admin');
  return array_reverse(Db::todos('SELECT id, autor, texto, tarefas, criado_em FROM ia_chat WHERE confeitaria_id = @cid ORDER BY id DESC LIMIT 100'));
});
Rotas::post('/ia/chat', function () {
  exigirPapel('admin');
  $d = validar(['texto' => T(2000, 2, 'escreva o comando')], Req::$corpo);
  Db::exec("INSERT INTO ia_chat (confeitaria_id, usuario_id, autor, texto) VALUES (@cid, @uid, 'admin', :t)", ['t' => $d['texto']]);
  if (!iaConfig(Ctx::$cid, 'gerente')['ativo']) {
    Db::exec("INSERT INTO ia_chat (confeitaria_id, autor, texto) VALUES (@cid, 'sistema', 'A Gerente Geral está suspensa. Ative-a para que ela receba comandos.')");
    return ['ok' => false];
  }
  $id = iaTarefa(Ctx::$cid, 'gerente', 'comando', 'Comando: ' . mb_substr($d['texto'], 0, 120), ['texto' => $d['texto']], 'admin', 2, null, Ctx::$uid);
  auditar('ia_comando', 'ia_tarefas', $id, null, ['texto' => mb_substr($d['texto'], 0, 500)]);
  criado();
  return ['ok' => true, 'tarefa_id' => $id];
});

// ------------------------------------------------------------------ atendimento
Rotas::get('/ia/atendimento/rascunhos', function () {
  exigirPapel('admin', 'operador');
  $st = Req::q('status');
  $w = $st ? ' AND r.status = :st' : " AND r.status IN ('pendente','bloqueado','escalado') AND r.decidido_em IS NULL";
  return Db::todos("SELECT r.id, r.atendimento_id, r.texto, r.classificacao, r.status, r.motivo, r.auditoria, r.criado_em, m.texto mensagem_cliente, c.nome cliente, a.assunto, a.ia_status
      FROM ia_rascunhos_atendimento r JOIN mensagens_atendimento m ON m.id = r.mensagem_id JOIN atendimentos a ON a.id = r.atendimento_id JOIN clientes c ON c.id = a.cliente_id
      WHERE r.confeitaria_id = @cid$w ORDER BY r.criado_em DESC LIMIT 100", $st ? ['st' => $st] : []);
});
Rotas::post('/ia/atendimento/rascunhos/{id}/aprovar', function ($a) {
  exigirPapel('admin', 'operador');
  $r = Db::um('SELECT * FROM ia_rascunhos_atendimento WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]) ?? erro(404, 'Rascunho não encontrado.');
  if ($r['decidido_em']) erro(409, 'Este rascunho já foi decidido.');
  $d = validar(['texto' => T(2000, 1, 'escreva a resposta')], ['texto' => Req::$corpo['texto'] ?? $r['texto']]);
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $r['atendimento_id'], 'autor_tipo' => 'equipe', 'autor_id' => Ctx::$uid, 'texto' => $d['texto'], 'lida_equipe' => true]);
  Db::exec('UPDATE atendimentos SET ultima_mensagem_em = CURRENT_TIMESTAMP(6) WHERE id = :id AND confeitaria_id = @cid', ['id' => $r['atendimento_id']]);
  Db::exec("UPDATE ia_rascunhos_atendimento SET status = 'aprovado', decidido_por = @uid, decidido_em = UTC_TIMESTAMP(), texto = :t WHERE id = :id", ['t' => $d['texto'], 'id' => $a['id']]);
  iaLog(Ctx::$cid, 'atendimento', 'rascunho_aprovado_pela_equipe', $d['texto'] === $r['texto'] ? 'Enviado sem alterações.' : 'Enviado com edição da equipe.', null, true);
  return ['ok' => true];
});
Rotas::post('/ia/atendimento/rascunhos/{id}/rejeitar', function ($a) {
  exigirPapel('admin', 'operador');
  $n = Db::exec("UPDATE ia_rascunhos_atendimento SET status = IF(status = 'escalado', 'escalado', 'rejeitado'), decidido_por = @uid, decidido_em = UTC_TIMESTAMP() WHERE id = :id AND confeitaria_id = @cid AND decidido_em IS NULL", ['id' => $a['id']]);
  if (!$n) erro(404, 'Rascunho não encontrado ou já decidido.');
  iaLog(Ctx::$cid, 'atendimento', 'rascunho_rejeitado_pela_equipe', null, null, true);
  return ['ok' => true];
});
Rotas::post('/ia/atendimento/{id}/ia', function ($a) {
  exigirPapel('admin', 'operador');
  $ativar = (bool)(Req::$corpo['ativa'] ?? true);
  Db::exec('UPDATE atendimentos SET ia_status = :s WHERE id = :id AND confeitaria_id = @cid', ['s' => $ativar ? null : 'humano', 'id' => $a['id']]);
  return ['ok' => true, 'ia_status' => $ativar ? null : 'humano'];
});

// ------------------------------------------------------------------ financeiro inteligente
Rotas::get('/ia/financeiro/painel', function () {
  exigirPapel('admin');
  $de = dataValida(Req::q('de')) ? Req::q('de') : inicioMes(hojeSP());
  $ate = dataValida(Req::q('ate')) ? Req::q('ate') : hojeSP();
  if ($de > $ate) erro(400, 'Período inválido.');
  $a = iaFinAnalisar($de, $ate);
  $ult = Db::um("SELECT id, resultado, parecer, revisada_por, concluido_em, status FROM ia_tarefas WHERE confeitaria_id = @cid AND agente = 'financeira' AND status IN ('concluida','reprovada') ORDER BY concluido_em DESC LIMIT 1");
  $leitura = $ult ? (iaJson($ult['resultado'])['leitura_ia'] ?? null) : null;
  // Série mensal (6 meses) para o gráfico
  $serie = Db::todos("SELECT DATE_FORMAT(m.mes, '%Y-%m') mes,
      (SELECT COALESCE(SUM(valor),0) FROM entradas e WHERE e.confeitaria_id = @cid AND e.status = 'recebido' AND DATE_FORMAT(e.data, '%Y-%m') = DATE_FORMAT(m.mes, '%Y-%m')) entradas,
      (SELECT COALESCE(SUM(valor),0) FROM despesas d WHERE d.confeitaria_id = @cid AND d.status <> 'cancelado' AND DATE_FORMAT(d.data_vencimento, '%Y-%m') = DATE_FORMAT(m.mes, '%Y-%m')) despesas
      FROM (SELECT DATE_SUB(:h, INTERVAL n MONTH) mes FROM (SELECT 0 n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5) x) m ORDER BY mes", ['h' => inicioMes(hojeSP())]);
  return $a + ['serie_mensal' => $serie, 'ultima_analise_ia' => $ult ? ['id' => $ult['id'], 'leitura' => $leitura, 'parecer' => $ult['parecer'], 'status' => $ult['status'], 'quando' => $ult['concluido_em']] : null, 'ia' => IA::situacao()];
});
Rotas::post('/ia/financeiro/classificacoes/aplicar', function () {
  exigirPapel('admin');
  $ids = array_values(array_filter((array)(Req::$corpo['ids'] ?? []), 'is_string'));
  if (!$ids || count($ids) > 200) erro(400, 'Dados inválidos. ids: informe as despesas');
  $n = 0;
  foreach ($ids as $id) {
    $d = Db::um('SELECT id, descricao, categoria FROM despesas WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]);
    if (!$d) continue;
    $g = iaFinGrupo('', (string)$d['descricao']); // recalculado no servidor (não confia na tela)
    if ($g === 'outras') continue;
    Db::exec('UPDATE despesas SET categoria = :c WHERE id = :id AND confeitaria_id = @cid', ['c' => iaFinNomeGrupo($g), 'id' => $id]);
    $n++;
  }
  auditar('ia_classificacao_aprovada', 'despesas', null, null, ['quantidade' => $n]);
  iaLog(Ctx::$cid, 'financeira', 'classificacao_aprovada_pelo_administrador', "$n despesa(s) reclassificada(s) com aprovação do administrador.", null, true);
  return ['aplicadas' => $n];
});

// ------------------------------------------------------------------ manutenção, testes e erros (plataforma)
Rotas::get('/ia/sistema', function () {
  exigirPapel('admin');
  $plat = iaAdminPlataforma();
  $ultTeste = Db::um("SELECT id, status, resumo, parecer, resultado, concluido_em FROM ia_tarefas WHERE agente = 'testes' AND status IN ('concluida','reprovada','aguardando_auditoria') ORDER BY concluido_em DESC LIMIT 1");
  $disp = Db::um("SELECT AVG(valor) disp, count(*) n FROM ia_metricas WHERE tipo = 'disponibilidade' AND criado_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR");
  $base = ['disponibilidade_24h' => $disp && $disp['n'] ? round((float)$disp['disp'], 4) : null,
    'ultimo_teste' => $ultTeste ? ['quando' => $ultTeste['concluido_em'], 'resumo' => $ultTeste['resumo'], 'status' => $ultTeste['status']] : null, 'admin_plataforma' => $plat];
  if (!$plat) return $base;
  $serie = fn(string $tipo) => Db::todos("SELECT DATE_FORMAT(criado_em, '%Y-%m-%d %H:00') hora, ROUND(AVG(valor),2) valor FROM ia_metricas WHERE tipo = :t AND criado_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR GROUP BY hora ORDER BY hora", ['t' => $tipo]);
  $ultimas = [];
  foreach (Db::todos("SELECT tipo, valor, detalhe, criado_em FROM ia_metricas m WHERE id IN (SELECT MAX(id) FROM ia_metricas GROUP BY tipo)") as $m) $ultimas[$m['tipo']] = $m;
  return $base + [
    'metricas' => $ultimas,
    'series' => ['latencia_api_ms' => $serie('latencia_api_ms'), 'latencia_banco_ms' => $serie('latencia_banco_ms'), 'disponibilidade' => $serie('disponibilidade'), 'memoria_livre' => $serie('memoria_livre')],
    'erros' => Db::todos('SELECT id, origem, nivel, mensagem, rota, ocorrencias, primeiro_em, ultimo_em, status, tarefa_id FROM ia_erros ORDER BY ultimo_em DESC LIMIT 100'),
    'correcoes' => Db::todos('SELECT c.id, c.explicacao, c.status, c.parecer_auditoria, c.criado_em, e.mensagem erro FROM ia_correcoes c LEFT JOIN ia_erros e ON e.id = c.erro_id ORDER BY c.criado_em DESC LIMIT 30'),
    'seguranca' => iaVerificarSeguranca(),
    'testes' => $ultTeste ? (iaJson($ultTeste['resultado'])['testes'] ?? []) : [],
    'teste_parecer' => $ultTeste['parecer'] ?? null,
  ];
});
Rotas::post('/ia/erros/{id}/status', function ($a) {
  exigirPapel('admin');
  if (!iaAdminPlataforma()) erro(403, 'Somente o administrador da plataforma.');
  $d = validar(['status' => ['enum', 'valores' => ['resolvido', 'ignorado', 'novo']]], Req::$corpo);
  if (!Db::exec('UPDATE ia_erros SET status = :s WHERE id = :id', ['s' => $d['status'], 'id' => $a['id']])) erro(404, 'Erro não encontrado.');
  return ['ok' => true];
});
Rotas::get('/ia/correcoes/{id}', function ($a) {
  exigirPapel('admin');
  if (!iaAdminPlataforma()) erro(403, 'Somente o administrador da plataforma.');
  $c = Db::um('SELECT * FROM ia_correcoes WHERE id = :id', ['id' => $a['id']]) ?? erro(404, 'Correção não encontrada.');
  $c['arquivos'] = iaJson($c['arquivos']); $c['validacao'] = iaJson($c['validacao']);
  return $c;
});
Rotas::post('/ia/correcoes/{id}/decidir', function ($a) {
  exigirPapel('admin');
  if (!iaAdminPlataforma()) erro(403, 'Somente o administrador da plataforma.');
  $d = validar(['decisao' => ['enum', 'valores' => ['aceita', 'rejeitada']]], Req::$corpo);
  if (!Db::exec("UPDATE ia_correcoes SET status = :s, atualizado_em = UTC_TIMESTAMP() WHERE id = :id AND status = 'aguardando_admin'", ['s' => $d['decisao'] === 'aceita' ? 'aceita_para_publicar' : 'rejeitada', 'id' => $a['id']])) erro(409, 'A correção não está aguardando decisão.');
  auditar('ia_correcao_' . $d['decisao'], 'ia_correcoes', $a['id']);
  return ['ok' => true, 'proximo_passo' => $d['decisao'] === 'aceita' ? 'Baixe os arquivos, aplique no projeto, gere um pacote com ./scripts/criar-pacote.sh e publique pela Central de Atualizações (backup, testes e reversão automáticos).' : null];
});

/** Erros da interface (navegador) — público, com limite por IP e tamanho; sem dados do usuário. */
Rotas::publica('POST', '/ia/erros/interface', function () {
  $c = Req::$corpo;
  $msg = mb_substr(trim((string)($c['mensagem'] ?? '')), 0, 500);
  if ($msg === '') return ['ok' => false];
  $chave = 'fe:' . ip();
  $n = (int)(Db::valor('SELECT n FROM tentativas_acesso WHERE chave = :c AND ate > UTC_TIMESTAMP()', ['c' => $chave]) ?? 0);
  if ($n >= 30) return ['ok' => false];
  Db::exec('INSERT INTO tentativas_acesso (chave, n, ate) VALUES (:c, 1, UTC_TIMESTAMP() + INTERVAL 10 MINUTE) ON DUPLICATE KEY UPDATE n = IF(ate > UTC_TIMESTAMP(), n + 1, 1), ate = IF(ate > UTC_TIMESTAMP(), ate, VALUES(ate))', ['c' => $chave]);
  Db::confirmar(); Db::iniciar();
  iaRegistrarErro('frontend', $msg, mb_substr((string)($c['pilha'] ?? ''), 0, 2000), mb_substr((string)($c['tela'] ?? ''), 0, 200), 'erro');
  return ['ok' => true];
});

// ------------------------------------------------------------------ monitoramento do serviço (Cron) e da integração Anthropic
/**
 * Estado real do serviço, calculado pelos sinais que o próprio trabalhador grava no banco (nunca pela existência
 * de processo ou container): ativo = sinal recente; iniciando = execução registrada há instantes sem sinal ainda;
 * erro = a última execução terminou em erro; parado = sem sinal recente.
 */
/** Data/hora UTC do banco (com "T"/"Z" ou não) em segundos Unix. */
function iaTs(?string $s): int { return $s ? (int)strtotime(str_replace(['T', 'Z'], [' ', ''], $s) . ' UTC') : 0; }

function iaEstadoServico(array $serv, ?array $ult): string {
  if ($serv['online']) return 'ativo';
  if ($ult && $ult['status'] === 'erro' && iaTs($ult['ultimo_sinal']) > time() - 900) return 'erro';
  if ($ult && $ult['status'] === 'em_andamento' && iaTs($ult['ultimo_sinal']) > time() - 30) return 'iniciando';
  return 'parado';
}

Rotas::get('/ia/monitoramento', function () {
  exigirPapel('admin');
  $plat = iaAdminPlataforma();
  $esc = iaEscoposVisiveis();
  $ph = implode(',', array_map(fn($i) => ":e$i", array_keys($esc)));
  $p = []; foreach ($esc as $i => $e) $p["e$i"] = $e;
  $w = "confeitaria_id IN ($ph)";
  $serv = iaServico();
  $ult = Db::um('SELECT * FROM ia_execucoes ORDER BY id DESC LIMIT 1');
  $intervalo = max(30, (int)IA::env('IA_CRON_INTERVALO', '60'));
  $proxima = null; $atrasada = false;
  if ($ult && in_array($ult['modo'], ['cron'], true)) {
    $t = iaTs($ult['iniciado_em']) + $intervalo;
    $proxima = gmdate('Y-m-d H:i:s', $t);
    $atrasada = !$serv['online'] && time() > $t + 45; // devia ter começado há mais de 45 s
  }
  $c = Db::um("SELECT SUM(status = 'pendente' AND (proxima_tentativa_em IS NULL OR proxima_tentativa_em <= UTC_TIMESTAMP())) aguardando,
      SUM(status = 'pendente' AND proxima_tentativa_em > UTC_TIMESTAMP()) nova_tentativa, SUM(status = 'em_execucao') em_execucao,
      SUM(status IN ('aguardando_auditoria','aguardando_admin')) em_revisao,
      SUM(status = 'concluida' AND concluido_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR) concluidas_24h, SUM(status = 'concluida' AND concluido_em > UTC_TIMESTAMP() - INTERVAL 30 DAY) concluidas_30d,
      SUM(status IN ('falhou','reprovada') AND concluido_em > UTC_TIMESTAMP() - INTERVAL 24 HOUR) erros_24h, SUM(status IN ('falhou','reprovada') AND concluido_em > UTC_TIMESTAMP() - INTERVAL 30 DAY) erros_30d
      FROM ia_tarefas WHERE $w", $p) ?? [];
  $n = fn($k) => (int)($c[$k] ?? 0);
  $agentes = [];
  foreach (iaEquipe() as $k => $def) {
    if ($def['escopo'] === 'plataforma' && !$plat) continue;
    $cfg = iaConfig(Ctx::$cid, $k);
    $agentes[] = ['agente' => $k, 'nome' => $def['nome'], 'titulo' => $def['titulo'], 'escopo' => $def['escopo'], 'ativo' => $cfg['ativo'], 'limitado' => $cfg['limitado'],
      'ultima_atividade' => $cfg['ultima_atividade'], 'ultimo_erro' => $plat ? $cfg['ultimo_erro'] : null,
      'na_fila' => (int)Db::valor("SELECT count(*) FROM ia_tarefas WHERE agente = :a AND status = 'pendente' AND confeitaria_id IN ($ph)", $p + ['a' => $k])];
  }
  return [
    'agora' => gmdate('Y-m-d H:i:s'),
    'servico' => ['estado' => iaEstadoServico($serv, $ult), 'ativo' => $serv['online'], 'ultimo_sinal' => $serv['ultimo_sinal'], 'servidor' => $serv['servidor'],
      'modo' => $ult['modo'] ?? null, 'intervalo_cron_s' => $intervalo],
    'ultima_execucao' => $ult ? ['inicio' => $ult['iniciado_em'], 'fim' => $ult['finalizado_em'], 'status' => $ult['status'], 'ciclos' => (int)$ult['ciclos'], 'tarefas' => (int)$ult['tarefas'],
      'tarefas_com_erro' => (int)$ult['tarefas_com_erro'], 'recuperadas' => (int)$ult['recuperadas'], 'motivo_fim' => $ult['motivo_fim'], 'erro' => $ult['erro']] : null,
    'proxima_execucao' => $proxima, 'proxima_atrasada' => $atrasada,
    'tarefas' => ['aguardando' => $n('aguardando'), 'nova_tentativa_agendada' => $n('nova_tentativa'), 'em_execucao' => $n('em_execucao'), 'em_revisao' => $n('em_revisao'),
      'concluidas_24h' => $n('concluidas_24h'), 'concluidas_30d' => $n('concluidas_30d'), 'com_erro_24h' => $n('erros_24h'), 'com_erro_30d' => $n('erros_30d')],
    'pendentes' => Db::todos("SELECT id, agente, tipo, titulo, prioridade, tentativas, proxima_tentativa_em, criado_em FROM ia_tarefas WHERE status = 'pendente' AND $w ORDER BY prioridade, criado_em LIMIT 30", $p),
    'com_erro' => Db::todos("SELECT id, agente, titulo, resumo, tentativas, concluido_em FROM ia_tarefas WHERE status IN ('falhou','reprovada') AND $w ORDER BY concluido_em DESC LIMIT 15", $p),
    'agentes' => $agentes,
    'atividades' => Db::todos("SELECT agente, acao, detalhes, decisao, criado_em FROM ia_atividades WHERE confeitaria_id IN ($ph) ORDER BY id DESC LIMIT 40", $p),
    'execucoes' => Db::todos('SELECT id, modo, status, iniciado_em, finalizado_em, ciclos, tarefas, tarefas_com_erro, recuperadas, motivo_fim FROM ia_execucoes ORDER BY id DESC LIMIT 15'),
    'erros_servico' => $plat ? Db::todos("SELECT mensagem, ocorrencias, ultimo_em FROM ia_erros WHERE origem = 'trabalhador' ORDER BY ultimo_em DESC LIMIT 5") : [],
    'ia' => IA::situacao() + ['pode_testar' => true],
  ];
});

/** Teste de chave e conectividade com a Anthropic (sem gerar texto, sem gastar tokens, sem revelar a chave). */
Rotas::post('/ia/testar-conexao', function () {
  exigirPapel('admin');
  $ult = (int)(Db::valor("SELECT valor FROM sistema WHERE chave = 'ia_teste_conexao'") ?? 0);
  if ($ult > time() - 10) erro(429, 'Aguarde alguns segundos antes de testar novamente.');
  Db::exec("INSERT INTO sistema (chave, valor) VALUES ('ia_teste_conexao', :v) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", ['v' => (string)time()]);
  $r = IA::testarConexao();
  auditar('ia_teste_conexao', 'ia', null, null, ['ok' => $r['ok'], 'etapa' => $r['etapa'], 'http' => $r['http'] ?? null]);
  return $r;
});

/** Tela "Monitoramento da Equipe de IA" (HTML estático; os dados vêm de /ia/monitoramento com a sessão do administrador). */
Rotas::get('/ia/monitoramento/pagina', function () {
  exigirPapel('admin');
  return new RespostaArquivo(dirname(__DIR__) . '/paginas/monitoramento-ia.html', 'text/html; charset=utf-8');
});
