<?php
/**
 * GERENTE GERAL — diretora da equipe. Interpreta comandos do administrador, delega tarefas às IAs
 * responsáveis, acompanha prazos, encaminha ocorrências (testes → manutenção → auditora → testes),
 * consolida resultados, revisa o trabalho da auditora e informa o administrador.
 */
declare(strict_types=1);

/** Catálogo de ações que a gerente pode delegar (o modelo de IA só escolhe dentre estas). */
function iaCatalogoAcoes(): array {
  return [
    'verificacao_completa' => ['Verificação completa do sistema (testes + saúde técnica)', [['testes', 'suite_completa', 'Bateria completa de testes'], ['manutencao', 'verificar_modulos', 'Verificação técnica de serviços, erros e segurança']]],
    'verificar_erros' => ['Verificar erros nos módulos', [['manutencao', 'verificar_modulos', 'Verificação de erros, serviços e segurança'], ['testes', 'suite_completa', 'Testes de todos os módulos']]],
    'analise_financeira' => ['Analisar gastos/finanças de um período', [['financeira', 'analise', 'Análise financeira do período']]],
    'reduzir_custos' => ['Identificar oportunidades de reduzir custos', [['financeira', 'reduzir_custos', 'Oportunidades de redução de custos']]],
    'revisar_respostas' => ['Revisar as respostas automáticas do atendimento', [['auditora', 'revisar_respostas', 'Revisão das respostas automáticas']]],
    'auditoria_geral' => ['Auditoria geral da equipe de IA', [['auditora', 'auditoria_geral', 'Auditoria geral']]],
  ];
}

/** Interpretação por palavras-chave (usada quando o modelo de IA não está configurado). */
function iaInterpretarPorRegras(string $texto): array {
  $t = mb_strtolower($texto);
  $acoes = [];
  if (preg_match('/verifica[çc][ãa]o completa|verifique o sistema|checagem completa|teste(s)? completo|testar tudo|verificar tudo/u', $t)) $acoes[] = 'verificacao_completa';
  if (preg_match('/erro|falha|m[óo]dulo|bug|quebrad/u', $t) && !in_array('verificacao_completa', $acoes, true)) $acoes[] = 'verificar_erros';
  if (preg_match('/reduzir|economi|cortar|diminuir (os )?(custo|gasto)|oportunidade/u', $t)) $acoes[] = 'reduzir_custos';
  elseif (preg_match('/gasto|despesa|financ|custo|caixa|lucro|margem/u', $t)) $acoes[] = 'analise_financeira';
  if (preg_match('/respostas? autom[áa]tica|atendimento|revis(e|ar) (as )?respostas/u', $t)) $acoes[] = 'revisar_respostas';
  if (preg_match('/auditoria|auditar|fiscaliz/u', $t)) $acoes[] = 'auditoria_geral';
  $periodo = null;
  if (preg_match('/m[êe]s passado|[úu]ltimo m[êe]s/u', $t)) { $ini = inicioMes(addDias(inicioMes(hojeSP()), -1)); $periodo = [$ini, fimMes($ini)]; }
  elseif (preg_match('/semana/u', $t)) $periodo = [addDias(hojeSP(), -6), hojeSP()];
  elseif (preg_match('/ano/u', $t)) $periodo = [substr(hojeSP(), 0, 4) . '-01-01', hojeSP()];
  return ['acoes' => array_values(array_unique($acoes)), 'periodo' => $periodo];
}

/** Tarefa "comando": interpreta e delega. Os resultados chegam depois (consolidação). */
function iaGerenteComando(array $t, array $d): array {
  $cid = $d['confeitaria'];
  $texto = (string)($d['texto'] ?? '');
  $catalogo = iaCatalogoAcoes();
  $interpretacao = 'regras';
  $plano = null; $resposta = null;
  if (IA::configurada() && iaPode($cid, 'gerente', 'interpretar_comandos')) {
    try {
      $lista = implode("\n", array_map(fn($k, $v) => "- $k: $v[0]", array_keys($catalogo), $catalogo));
      $r = IA::chamar(['system' => "Você é a Gerente Geral de uma equipe de IAs que administra o sistema de uma confeitaria. Interprete o comando do administrador e escolha quais ações delegar, SOMENTE entre estas:\n$lista\nSe o comando pedir algo fora da lista (ex.: pagar, apagar dados, mudar permissões), não delegue e explique que precisa da aprovação/ação do administrador. Datas de hoje: " . hojeSP() . ".\nResponda SOMENTE JSON: {\"acoes\": [\"chave\", ...], \"periodo\": {\"de\": \"AAAA-MM-DD\", \"ate\": \"AAAA-MM-DD\"} ou null, \"mensagem\": \"o que você vai fazer, em 1-2 frases, em português\"}",
        'messages' => [['role' => 'user', 'content' => $texto]], 'max_tokens' => 2000, 'effort' => 'low'], $cid, 'gerente', $t['id']);
      $j = json_decode(trim(preg_replace('/^```(json)?|```$/m', '', IA::texto($r))), true);
      if (is_array($j) && is_array($j['acoes'] ?? null)) {
        $plano = ['acoes' => array_values(array_filter($j['acoes'], fn($a) => isset($catalogo[$a]))), 'periodo' => (isset($j['periodo']['de'], $j['periodo']['ate']) && dataValida($j['periodo']['de']) && dataValida($j['periodo']['ate'])) ? [$j['periodo']['de'], $j['periodo']['ate']] : null];
        $resposta = (string)($j['mensagem'] ?? '');
        $interpretacao = 'ia';
      }
    } catch (IAErro|IAOrcamentoEsgotado $e) { $resposta = null; iaLog($cid, 'gerente', 'erro_ia', $e->getMessage(), $t['id']); }
  }
  $plano ??= iaInterpretarPorRegras($texto);
  if (!$plano['acoes']) {
    $msg = $resposta ?: 'Não identifiquei uma ação que eu possa delegar. Posso: ' . implode('; ', array_map(fn($v) => mb_strtolower($v[0]), $catalogo)) . '.';
    iaChatGerente($cid, $msg);
    return ['status' => 'concluida', 'resumo' => 'Comando sem ação delegável.', 'resultado' => ['interpretacao' => $interpretacao]];
  }
  if (!iaPode($cid, 'gerente', 'delegar_tarefas')) { iaChatGerente($cid, 'A permissão "distribuir tarefas" da gerente está desligada.'); return ['status' => 'falhou', 'resumo' => 'Sem permissão para delegar.']; }
  $filhas = [];
  foreach ($plano['acoes'] as $a) foreach ($catalogo[$a][1] as [$ag, $tipo, $titulo]) {
    $dados = $plano['periodo'] ? ['de' => $plano['periodo'][0], 'ate' => $plano['periodo'][1]] : [];
    if ($a === 'reduzir_custos') $dados['foco'] = 'reduzir_custos';
    try { $filhas[] = iaTarefa($cid, $ag, $tipo, $titulo, $dados, 'agente:gerente', 2, $t['id'], $t['solicitada_por']); }
    catch (InvalidArgumentException $e) { iaChatGerente($cid, 'Não delegado: ' . $e->getMessage()); }
  }
  $nomes = array_map(fn($a) => $catalogo[$a][0], $plano['acoes']);
  iaLog($cid, 'gerente', 'delegou', 'Comando "' . mb_substr($texto, 0, 120) . '" → ' . implode(', ', $nomes) . " (interpretação por $interpretacao).", $t['id'], true);
  iaChatGerente($cid, ($resposta ?: 'Entendido. Vou cuidar disto: ' . implode('; ', $nomes) . '.') . ' Distribuí ' . count($filhas) . ' tarefa(s) para a equipe e aviso aqui quando terminarem.' . ($interpretacao === 'regras' ? ' (Interpretado por palavras-chave: o modelo de IA não está configurado.)' : ''));
  // A tarefa-mãe fica "em execução" até as filhas terminarem; a supervisão consolida
  return ['status' => 'em_execucao', 'resumo' => 'Delegado: ' . implode(', ', $nomes), 'resultado' => ['filhas' => $filhas, 'interpretacao' => $interpretacao, 'plano' => $plano]];
}

function iaChatGerente(string $cid, string $texto, ?array $tarefas = null): void {
  Db::exec("INSERT INTO ia_chat (confeitaria_id, autor, texto, tarefas) VALUES (:c, 'gerente', :t, :ta)", ['c' => $cid, 't' => $texto, 'ta' => $tarefas ? json_encode($tarefas) : null]);
  iaMsg($cid, 'gerente', 'admin', 'relatorio', mb_substr($texto, 0, 1000));
}

/** Consolida um comando cujas tarefas terminaram: resumo para o administrador. */
function iaGerenteConsolidar(string $cid, array $mae): void {
  $filhas = Db::todos('SELECT agente, tipo, titulo, status, resumo, parecer FROM ia_tarefas WHERE pai_id = :p', ['p' => $mae['id']]);
  $linhas = [];
  foreach ($filhas as $f) $linhas[] = sprintf('• %s — %s: %s%s', iaEquipe()[$f['agente']]['nome'], $f['titulo'], $f['resumo'] ?: $f['status'], $f['status'] === 'reprovada' ? " (reprovada pela auditora: {$f['parecer']})" : ($f['parecer'] ? ' ✔ conferido pela auditora' : ''));
  $texto = "Concluído o comando \"" . mb_substr((string)(iaArr($mae['dados'])['texto'] ?? ''), 0, 100) . "\":\n" . implode("\n", $linhas);
  if (IA::configurada()) {
    try {
      $r = IA::chamar(['system' => 'Você é a Gerente Geral. Resuma para a dona da confeitaria, em português, de forma clara e curta (até 120 palavras), os resultados abaixo, destacando o que exige decisão dela. Não invente números: use só os do texto.', 'messages' => [['role' => 'user', 'content' => $texto]], 'max_tokens' => 1500, 'effort' => 'low'], $cid, 'gerente', $mae['id']);
      $texto .= "\n\n" . IA::texto($r);
    } catch (Throwable) {}
  }
  iaChatGerente($cid, $texto, array_column(Db::todos('SELECT id FROM ia_tarefas WHERE pai_id = :p', ['p' => $mae['id']]), 'id'));
  Db::exec("UPDATE ia_tarefas SET status = 'concluida', concluido_em = UTC_TIMESTAMP(), resumo = :r WHERE id = :id", ['r' => count($filhas) . ' tarefa(s) concluída(s) e consolidada(s).', 'id' => $mae['id']]);
  iaLog($cid, 'gerente', 'consolidou', 'Resultados consolidados e enviados ao administrador.', $mae['id'], true);
}

/**
 * Supervisão (a cada ciclo): cobra tarefas paradas, consolida comandos, encaminha ocorrências,
 * aciona a auditora e informa o administrador. $cid pode ser IA_PLATAFORMA.
 */
function iaGerenteSupervisionar(string $cid): void {
  // Tarefas presas (processo interrompido): até 2 novas tentativas
  foreach (Db::todos("SELECT id, tentativas, agente, titulo FROM ia_tarefas WHERE confeitaria_id = :c AND status = 'em_execucao' AND tipo <> 'comando' AND iniciado_em < UTC_TIMESTAMP() - INTERVAL 20 MINUTE", ['c' => $cid]) as $x) {
    if ($x['tentativas'] < 2) { Db::exec("UPDATE ia_tarefas SET status = 'pendente' WHERE id = :id", ['id' => $x['id']]); iaLog($cid, 'gerente', 'cobrou_tarefa', "Tarefa parada reenviada: {$x['titulo']}", $x['id'], true); }
    else { Db::exec("UPDATE ia_tarefas SET status = 'falhou', erro = 'Não concluída após 3 tentativas.', concluido_em = UTC_TIMESTAMP() WHERE id = :id", ['id' => $x['id']]); iaMsg($cid, 'gerente', 'admin', 'alerta', "Tarefa não concluída após 3 tentativas: {$x['titulo']} ({$x['agente']})", null, $x['id']); }
  }
  // Comandos com todas as tarefas filhas encerradas → consolidar
  foreach (Db::todos("SELECT * FROM ia_tarefas WHERE confeitaria_id = :c AND tipo = 'comando' AND status = 'em_execucao'", ['c' => $cid]) as $mae) {
    $aberto = (int)Db::valor("SELECT count(*) FROM ia_tarefas WHERE pai_id = :p AND status IN ('pendente','em_execucao','aguardando_auditoria')", ['p' => $mae['id']]);
    if ($aberto === 0) iaGerenteConsolidar($cid, $mae);
  }
  // Ocorrências novas (falha de teste, alerta de monitoramento) → manutenção analisa
  if ($cid === IA_PLATAFORMA) {
    foreach (Db::todos("SELECT id, mensagem FROM ia_erros WHERE status IN ('novo','reaberto') AND tarefa_id IS NULL AND origem IN ('teste','backend','frontend') ORDER BY ultimo_em DESC LIMIT 5") as $e) {
      try { $tid = iaTarefa(IA_PLATAFORMA, 'manutencao', 'analisar_erro', 'Analisar: ' . mb_substr($e['mensagem'], 0, 120), ['erro_id' => $e['id']], 'agente:gerente', 2); }
      catch (InvalidArgumentException) { break; }
      Db::exec("UPDATE ia_erros SET tarefa_id = :t, status = 'em_analise' WHERE id = :id", ['t' => $tid, 'id' => $e['id']]);
      iaLog(IA_PLATAFORMA, 'gerente', 'encaminhou_ocorrencia', 'Erro encaminhado à manutenção: ' . mb_substr($e['mensagem'], 0, 200), $tid, true);
    }
  }
  // Trabalhos aguardando auditoria → tarefa para a auditora (ou para a gerente, se o trabalho é da auditora)
  foreach (Db::todos("SELECT id, agente, titulo FROM ia_tarefas WHERE confeitaria_id = :c AND status = 'aguardando_auditoria' AND NOT EXISTS (SELECT 1 FROM ia_tarefas r WHERE r.tipo = 'revisar' AND r.dados LIKE CONCAT('%', ia_tarefas.id, '%') AND r.status IN ('pendente','em_execucao'))", ['c' => $cid]) as $x) {
    $revisor = $x['agente'] === 'auditora' ? 'gerente' : 'auditora';
    try { iaTarefa($cid, $revisor, 'revisar', 'Revisar: ' . $x['titulo'], ['tarefa_id' => $x['id']], 'agente:gerente', 2); } catch (InvalidArgumentException $e) {
      // revisora suspensa: o trabalho fica aguardando e o administrador é avisado (nenhuma IA aprova o próprio trabalho)
      iaMsg($cid, 'gerente', 'admin', 'alerta', "Trabalho aguardando revisão, mas a revisora está suspensa: {$x['titulo']}", null, $x['id']);
      Db::exec("UPDATE ia_tarefas SET status = 'aguardando_admin' WHERE id = :id", ['id' => $x['id']]);
    }
  }
}

/** Tarefa "revisar" (executada pela auditora, ou pela gerente quando o trabalho é da auditora). */
function iaRevisar(array $t, array $d, string $revisor): array {
  $alvo = Db::um('SELECT * FROM ia_tarefas WHERE id = :id', ['id' => $d['tarefa_id'] ?? '']);
  if (!$alvo || $alvo['status'] !== 'aguardando_auditoria') return ['status' => 'cancelada', 'resumo' => 'Nada a revisar.'];
  if ($alvo['agente'] === $revisor) return ['status' => 'falhou', 'resumo' => 'Uma IA não pode aprovar o próprio trabalho.'];
  if ($revisor === 'auditora' && !iaPode($alvo['confeitaria_id'] === IA_PLATAFORMA ? ($d['confeitaria'] ?? IA_PLATAFORMA) : $alvo['confeitaria_id'], 'auditora', 'revisar_trabalhos')) return ['status' => 'falhou', 'resumo' => 'Permissão de revisão desligada.'];
  if ($revisor === 'gerente') {
    $res = iaArr($alvo['resultado']) ?: [];
    $ok = is_array($res) && $res !== []; $parecer = $ok ? 'Revisado pela gerente: relatório da auditora com evidências.' : 'Reprovado pela gerente: auditoria sem resultado.'; $conf = [];
  } else [$ok, $parecer, $conf] = iaAuditarTarefa($alvo);
  $cidAlvo = $alvo['confeitaria_id'];
  Db::exec("UPDATE ia_tarefas SET status = :s, revisada_por = :r, parecer = :p, concluido_em = UTC_TIMESTAMP() WHERE id = :id",
    ['s' => $ok ? 'concluida' : 'reprovada', 'r' => $revisor, 'p' => mb_substr($parecer, 0, 2000), 'id' => $alvo['id']]);
  iaLog($cidAlvo, $revisor, $ok ? 'aprovou' : 'reprovou', "{$alvo['titulo']}: $parecer", $alvo['id'], true);
  iaMsg($cidAlvo, $revisor, 'gerente', 'resultado', ($ok ? 'Aprovado' : 'Reprovado') . ": {$alvo['titulo']} — $parecer", $conf, $alvo['id']);
  if (!$ok && $alvo['tentativas'] < 1 && in_array($alvo['agente'], ['financeira', 'testes'], true)) {
    // Reprovado: a gerente pede refazer uma vez
    try { iaTarefa($cidAlvo === IA_PLATAFORMA ? IA_PLATAFORMA : $cidAlvo, $alvo['agente'], $alvo['tipo'], 'Refazer: ' . $alvo['titulo'], iaArr($alvo['dados']) ?: [], 'agente:gerente', 2, $alvo['pai_id']); } catch (InvalidArgumentException) {}
  }
  // Correção de código aprovada: reteste em produção e aviso ao administrador (publicar exige autorização)
  if ($ok && $alvo['agente'] === 'manutencao' && $alvo['tipo'] === 'analisar_erro') {
    $r = iaArr($alvo['resultado']) ?: [];
    if (!empty($r['correcao_id'])) {
      Db::exec("UPDATE ia_correcoes SET status = 'aguardando_admin' WHERE id = :id AND status = 'aprovada_auditoria'", ['id' => $r['correcao_id']]);
      iaMsg(IA_PLATAFORMA, 'gerente', 'admin', 'alerta', 'Correção de código pronta, validada nos testes e aprovada pela auditora. Publicar exige a sua autorização (pacote assinado pela Central de Atualizações).', ['correcao_id' => $r['correcao_id']], $alvo['id']);
      try { iaTarefa(IA_PLATAFORMA, 'testes', 'reteste', 'Reteste após correção preparada', ['erro_id' => $r['erro']['id'] ?? null], 'agente:gerente', 3); } catch (InvalidArgumentException) {}
    }
  }
  return ['status' => 'concluida', 'resumo' => $parecer, 'resultado' => ['alvo' => $alvo['id'], 'aprovada' => $ok, 'conferencia' => $conf]];
}
