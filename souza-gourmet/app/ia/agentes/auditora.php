<?php
/**
 * IA AUDITORA — segunda camada de controle, independente. Revisa o trabalho das outras IAs refazendo as
 * conferências por outro caminho (consultas próprias ao banco, nova execução de testes, regras de segurança)
 * e, com o modelo configurado, uma revisão crítica do texto. Pode aprovar, reprovar e bloquear.
 * O trabalho da auditora é revisado pela gerente (ninguém aprova o próprio trabalho).
 */
declare(strict_types=1);

/** Revisa uma tarefa concluída por outra IA. Devolve [aprovada(bool), parecer(string), detalhes(array)]. */
function iaAuditarTarefa(array $alvo): array {
  $res = iaArr($alvo['resultado']) ?: [];
  $d = iaArr($alvo['dados']) ?: [];
  $problemas = []; $conferido = [];
  switch ($alvo['agente'] . ':' . $alvo['tipo']) {
    case 'financeira:analise': case 'financeira:reduzir_custos':
      // Refaz os totais por consultas próprias e compara
      $de = $res['periodo']['de'] ?? null; $ate = $res['periodo']['ate'] ?? null;
      if (!$de) { $problemas[] = 'relatório sem período'; break; }
      $ent = (float)Db::valor("SELECT ROUND(SUM(valor),2) FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data >= :de AND data <= :ate", ['de' => $de, 'ate' => $ate]);
      $des = (float)Db::valor("SELECT ROUND(SUM(valor),2) FROM despesas WHERE confeitaria_id = @cid AND status IN ('pendente','pago','atrasado') AND data_vencimento >= :de AND data_vencimento <= :ate", ['de' => $de, 'ate' => $ate]);
      $somaGrupos = round(array_sum(array_column($res['grupos'] ?? [], 'valor')), 2);
      $conferido = ['entradas' => [$res['resumo']['entradas'] ?? null, $ent], 'despesas' => [$res['resumo']['despesas'] ?? null, $des], 'soma_dos_grupos' => [$somaGrupos, $des]];
      foreach ($conferido as $k => [$a, $b]) if (abs((float)$a - $b) > 0.01) $problemas[] = "$k divergente: relatório R\$ $a × conferência R\$ $b";
      $pct = array_sum(array_column($res['orcamento_recomendado'] ?? [], 'percentual'));
      if (($res['orcamento_recomendado'] ?? []) && abs($pct - 1) > 0.01) $problemas[] = 'distribuição de orçamento não soma 100%';
      if (!empty($res['leitura_ia'])) {
        // Todo valor citado pela IA precisa existir nos números calculados
        $nums = []; array_walk_recursive($res, function ($v, $k) use (&$nums) { if (is_numeric($v) && $k !== 'leitura_ia') $nums[] = round(abs((float)$v), 2); });
        if (preg_match_all('/R\$\s*([\d.]+(?:,\d{1,2})?)/u', $res['leitura_ia'], $mm))
          foreach ($mm[1] as $txt) { $v = round((float)str_replace(',', '.', str_replace('.', '', $txt)), 2); if (!in_array($v, $nums, false) && !array_filter($nums, fn($n) => abs($n - $v) < 0.01)) $problemas[] = "a leitura da IA cita R\$ $txt, que não está nos números calculados"; }
      }
      break;
    case 'testes:suite_completa': case 'testes:reteste':
      $lista = $res['testes'] ?? [];
      if (count($lista) < 10) $problemas[] = 'bateria de testes incompleta (' . count($lista) . ' verificações)';
      if (($res['total'] ?? 0) !== count($lista) || ($res['falhas'] ?? -1) !== count(array_filter($lista, fn($x) => !$x['ok']))) $problemas[] = 'contagem de falhas não confere com a lista';
      // Independência: a auditora confere por conta própria a saúde da aplicação em produção
      $s = iaHttp(rtrim(IA::env('VDC_URL_INTERNA', 'http://app'), '/') . '/api/saude');
      $conferido['producao_saude'] = $s['status'];
      if ($s['status'] !== 200) $problemas[] = "a aplicação em produção não respondeu à auditora (HTTP {$s['status']})";
      break;
    case 'manutencao:verificar_modulos':
      if (!isset($res['seguranca'], $res['alertas'])) $problemas[] = 'relatório técnico incompleto';
      break;
    case 'manutencao:analisar_erro':
      if (!empty($res['correcao_id'])) {
        $c = Db::um('SELECT * FROM ia_correcoes WHERE id = :id', ['id' => $res['correcao_id']]);
        $arqs = json_decode((string)$c['arquivos'], true) ?: [];
        foreach (array_keys($arqs) as $rel) if (iaArquivoProtegido((string)$rel)) $problemas[] = "a correção altera arquivo protegido: $rel";
        $val = json_decode((string)$c['validacao'], true) ?: [];
        if (empty($val['ok'])) $problemas[] = 'a correção não passou nos testes do ambiente de testes';
        // Revisão crítica do código pela IA (quando configurada), independente de quem escreveu
        if (!$problemas && IA::configurada()) {
          try {
            $r = IA::chamar(['system' => 'Você é a IA Auditora. Revise criticamente uma correção de código PHP proposta por outra IA. Reprove se: muda comportamento além do erro, remove validação ou checagem de permissão, abre risco de segurança (injeção, XSS, acesso indevido), ou não corrige a causa. Responda SOMENTE JSON {"aprovada": true|false, "parecer": "texto curto em português"}.',
              'messages' => [['role' => 'user', 'content' => json_encode(['explicacao' => $c['explicacao'], 'arquivos' => $arqs, 'erro' => $res['erro']['mensagem'] ?? ''], JSON_UNESCAPED_UNICODE)]], 'max_tokens' => 4000, 'effort' => 'medium'], IA_PLATAFORMA, 'auditora', $alvo['id']);
            $j = json_decode(trim(preg_replace('/^```(json)?|```$/m', '', IA::texto($r))), true);
            if (!is_array($j) || empty($j['aprovada'])) $problemas[] = 'revisão do código: ' . ($j['parecer'] ?? 'resposta inválida');
            else $conferido['revisao_codigo'] = $j['parecer'] ?? 'aprovada';
          } catch (Throwable $e) { $problemas[] = 'revisão do código indisponível: ' . $e->getMessage(); }
        }
        Db::exec('UPDATE ia_correcoes SET status = :s, parecer_auditoria = :p, atualizado_em = UTC_TIMESTAMP() WHERE id = :id',
          ['s' => $problemas ? 'reprovada' : 'aprovada_auditoria', 'p' => $problemas ? implode('; ', $problemas) : 'Aprovada pela auditora.', 'id' => $c['id']]);
      }
      break;
    case 'auditora:auditoria_geral': case 'auditora:revisar_respostas':
      break; // revisado pela gerente (abaixo)
    default:
      if (!$res) $problemas[] = 'trabalho sem resultado registrado';
  }
  return [!$problemas, $problemas ? 'Reprovado: ' . implode('; ', $problemas) : 'Aprovado: conferência independente sem divergências.', $conferido];
}

/** Tarefa "auditoria_geral": revisa atividade recente de toda a equipe e procura problemas e conflitos. */
function iaAuditoriaGeral(array $t, array $d): array {
  $cid = $d['confeitaria'];
  $esc = [$cid, IA_PLATAFORMA];
  $p = [];
  $reprov = Db::todos("SELECT agente, tipo, parecer FROM ia_tarefas WHERE confeitaria_id IN (:a, :b) AND status = 'reprovada' AND concluido_em > UTC_TIMESTAMP() - INTERVAL 7 DAY", ['a' => $esc[0], 'b' => $esc[1]]);
  if ($reprov) $p[] = count($reprov) . ' trabalho(s) reprovado(s) nos últimos 7 dias.';
  $falhas = Db::todos("SELECT agente, count(*) n FROM ia_tarefas WHERE confeitaria_id IN (:a, :b) AND status = 'falhou' AND concluido_em > UTC_TIMESTAMP() - INTERVAL 7 DAY GROUP BY agente", ['a' => $esc[0], 'b' => $esc[1]]);
  foreach ($falhas as $f) $p[] = "{$f['n']} tarefa(s) com falha da IA \"{$f['agente']}\".";
  $paradas = Db::todos("SELECT agente, titulo FROM ia_tarefas WHERE confeitaria_id IN (:a, :b) AND status IN ('pendente','em_execucao') AND criado_em < UTC_TIMESTAMP() - INTERVAL 1 HOUR", ['a' => $esc[0], 'b' => $esc[1]]);
  if ($paradas) $p[] = count($paradas) . ' tarefa(s) sem conclusão há mais de 1 hora.';
  $bloq = (int)Db::valor("SELECT count(*) FROM ia_rascunhos_atendimento WHERE confeitaria_id = :c AND status = 'bloqueado' AND criado_em > UTC_TIMESTAMP() - INTERVAL 7 DAY", ['c' => $cid]);
  if ($bloq) $p[] = "$bloq resposta(s) automática(s) bloqueada(s) por informação incorreta nos últimos 7 dias.";
  $pend = (int)Db::valor("SELECT count(*) FROM ia_rascunhos_atendimento WHERE confeitaria_id = :c AND status = 'pendente' AND criado_em < UTC_TIMESTAMP() - INTERVAL 2 HOUR", ['c' => $cid]);
  if ($pend) $p[] = "$pend resposta(s) aguardando aprovação humana há mais de 2 horas — clientes sem retorno.";
  // Conflito entre recomendações: financeira sugere reduzir um grupo que a gerente mandou priorizar (ex.: marketing)
  $ultFin = Db::valor("SELECT resultado FROM ia_tarefas WHERE confeitaria_id = :c AND agente = 'financeira' AND status = 'concluida' ORDER BY concluido_em DESC LIMIT 1", ['c' => $cid]);
  if ($ultFin) { $f = json_decode((string)$ultFin, true); if (($f['previsao_30_dias']['saldo_previsto'] ?? 0) < 0 && array_filter($f['orcamento_recomendado'] ?? [], fn($o) => $o['grupo'] === 'marketing' && $o['percentual'] > 0.2)) $p[] = 'Conflito: saldo previsto negativo, mas o orçamento recomendado mantém mais de 20% em marketing.'; }
  $gasto = IA::gastoMes($cid);
  $res = ['problemas' => $p, 'reprovados' => $reprov, 'tarefas_paradas' => $paradas, 'gasto_ia_mes_usd' => round($gasto, 4)];
  iaLog($cid, 'auditora', 'auditoria_geral', $p ? implode(' ', $p) : 'Nenhum problema encontrado na equipe.', $t['id'], true);
  return ['status' => 'aguardando_auditoria', 'resumo' => $p ? count($p) . ' ponto(s) de atenção na equipe.' : 'Auditoria geral sem problemas.', 'resultado' => $res];
}

/** Tarefa "revisar_respostas": confere de novo as respostas automáticas enviadas/preparadas recentemente. */
function iaAuditoriaRespostas(array $t, array $d): array {
  $cid = $d['confeitaria'];
  $lista = Db::todos("SELECT id, texto, status, dados_usados, classificacao FROM ia_rascunhos_atendimento WHERE confeitaria_id = :c AND texto IS NOT NULL AND criado_em > UTC_TIMESTAMP() - INTERVAL 7 DAY ORDER BY criado_em DESC LIMIT 100", ['c' => $cid]);
  $ruins = [];
  foreach ($lista as $r) {
    $a = iaAuditarRespostaAtendimento((string)$r['texto'], json_decode((string)$r['dados_usados'], true) ?: []);
    if (!$a['aprovada']) $ruins[] = ['id' => $r['id'], 'status' => $r['status'], 'problemas' => $a['problemas'], 'texto' => mb_substr((string)$r['texto'], 0, 200)];
  }
  iaLog($cid, 'auditora', 'revisao_respostas', count($lista) . ' resposta(s) revisada(s), ' . count($ruins) . ' com problema.', $t['id'], true);
  return ['status' => 'aguardando_auditoria', 'resumo' => count($lista) . ' resposta(s) revisada(s); ' . count($ruins) . ' com informação que não confere com o sistema.', 'resultado' => ['revisadas' => count($lista), 'com_problema' => $ruins]];
}
