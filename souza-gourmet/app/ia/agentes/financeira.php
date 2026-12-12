<?php
/**
 * IA FINANCEIRA — análise de gastos, margens, desperdícios, fornecedores, previsão de caixa e orçamento.
 * Os números vêm SEMPRE de consultas ao banco (cálculo exato, sem IA). O modelo de IA, quando configurado,
 * só escreve a leitura e as recomendações a partir desses números. Nunca paga nem movimenta dinheiro.
 */
declare(strict_types=1);

/** Grupos de gasto acompanhados (nome => palavras que identificam a categoria/descrição). */
const IA_GRUPOS_GASTO = [
  'materia_prima' => ['Matéria-prima', ['ingrediente', 'matéria', 'materia', 'leite', 'chocolate', 'farinha', 'açúcar', 'acucar', 'manteiga', 'ovo', 'creme', 'cacau', 'confeito']],
  'embalagens' => ['Embalagens', ['embalag', 'caixa', 'forminha', 'pote', 'sacola', 'etiqueta', 'fita']],
  'funcionarios' => ['Funcionários', ['funcion', 'salário', 'salario', 'folha', 'diária', 'diaria', 'pró-labore', 'pro-labore', 'comiss', 'freelan']],
  'energia' => ['Energia', ['energia', 'luz', 'elétric', 'eletric', 'enel', 'cemig', 'light']],
  'agua' => ['Água', ['água', 'agua', 'sabesp', 'saneamento']],
  'aluguel' => ['Aluguel', ['aluguel', 'condomínio', 'condominio', 'iptu']],
  'marketing' => ['Marketing', ['marketing', 'anúncio', 'anuncio', 'propaganda', 'impulsion', 'instagram ads', 'meta ads', 'panfleto', 'brinde']],
  'taxas_plataformas' => ['Taxas de plataformas', ['taxa', 'ifood', 'rappi', 'maquininha', 'cartão', 'cartao', 'plataforma', 'mercado pago', 'pagseguro', 'stone']],
  'fornecedores' => ['Fornecedores', ['fornecedor']],
  'gas' => ['Gás', ['gás', 'gas ', 'botijão', 'botijao']],
  'internet' => ['Internet e telefone', ['internet', 'telefone', 'celular', 'wi-fi']],
  'transporte' => ['Transporte e entregas', ['transporte', 'entrega', 'motoboy', 'combustível', 'combustivel', 'uber']],
  'impostos' => ['Impostos', ['imposto', 'das ', 'mei', 'simples nacional', 'tributo']],
];

function iaFinGrupo(string $categoria, string $descricao = ''): string {
  $t = mb_strtolower($categoria . ' ' . $descricao) . ' ';
  // a categoria pesa mais que a descrição
  foreach ([mb_strtolower($categoria) . ' ', $t] as $texto)
    foreach (IA_GRUPOS_GASTO as $g => [, $palavras]) foreach ($palavras as $p) if (str_contains($texto, $p)) return $g;
  return 'outras';
}
function iaFinNomeGrupo(string $g): string { return IA_GRUPOS_GASTO[$g][0] ?? 'Outras despesas operacionais'; }

/**
 * Análise completa de um período (todos os valores em reais, calculados no banco).
 * Deve rodar com Ctx definido para a confeitaria (@cid).
 */
function iaFinAnalisar(string $de, string $ate): array {
  $dias = max(1, diasEntre($de, $ate) + 1);
  $antDe = addDias($de, -$dias); $antAte = addDias($de, -1);
  $tresDe = addDias($de, -90); $tresAte = addDias($de, -1);

  $receitas = (float)Db::valor("SELECT COALESCE(SUM(valor),0) FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);
  $receitasAnt = (float)Db::valor("SELECT COALESCE(SUM(valor),0) FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data BETWEEN :de AND :ate", ['de' => $antDe, 'ate' => $antAte]);
  $despesas = Db::todos("SELECT id, descricao, categoria, valor, status, data_vencimento, fornecedor_id FROM despesas WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data_vencimento BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);
  $hist = Db::todos("SELECT categoria, descricao, valor FROM despesas WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data_vencimento BETWEEN :de AND :ate", ['de' => $tresDe, 'ate' => $tresAte]);

  $porGrupo = []; $total = 0.0; $pagas = 0.0; $pendentes = 0.0; $porCategoria = [];
  foreach ($despesas as $d) {
    $g = iaFinGrupo((string)$d['categoria'], (string)$d['descricao']);
    $v = (float)$d['valor'];
    $porGrupo[$g] = ($porGrupo[$g] ?? 0) + $v;
    $porCategoria[$d['categoria']] = ($porCategoria[$d['categoria']] ?? 0) + $v;
    $total += $v;
    if ($d['status'] === 'pago') $pagas += $v; else $pendentes += $v;
  }
  $mediaHist = [];
  foreach ($hist as $h) { $g = iaFinGrupo((string)$h['categoria'], (string)$h['descricao']); $mediaHist[$g] = ($mediaHist[$g] ?? 0) + (float)$h['valor']; }
  foreach ($mediaHist as $g => $v) $mediaHist[$g] = $v / 90 * $dias; // média dos 90 dias anteriores, na mesma duração do período

  $grupos = []; $excessos = [];
  foreach ($porGrupo + array_fill_keys(array_keys($mediaHist), 0) as $g => $_) {
    $v = round($porGrupo[$g] ?? 0, 2); $m = round($mediaHist[$g] ?? 0, 2);
    $grupos[] = ['grupo' => $g, 'nome' => iaFinNomeGrupo($g), 'valor' => $v, 'media_anterior' => $m, 'participacao' => $total > 0 ? round($v / $total, 4) : 0];
    if ($m > 0 && $v > $m * 1.3 && $v - $m >= 50) $excessos[] = ['grupo' => $g, 'nome' => iaFinNomeGrupo($g), 'valor' => $v, 'media' => $m, 'acima' => round($v - $m, 2), 'percentual' => round(($v - $m) / $m, 4)];
  }
  usort($grupos, fn($a, $b) => $b['valor'] <=> $a['valor']);

  // Compras e fornecedores: gasto por fornecedor e aumento de preço de ingredientes (último preço × média anterior)
  $fornecedores = Db::todos("SELECT COALESCE(f.nome, 'Sem fornecedor') nome, SUM(c.valor_total) total, count(*) compras
      FROM compras c LEFT JOIN fornecedores f ON f.id = c.fornecedor_id WHERE c.confeitaria_id = @cid AND c.status <> 'cancelada' AND c.data BETWEEN :de AND :ate
      GROUP BY f.nome ORDER BY total DESC LIMIT 10", ['de' => $de, 'ate' => $ate]);
  $aumentos = [];
  foreach (Db::todos("SELECT i.id, i.nome, i.unidade, i.preco_compra / NULLIF(i.quantidade_compra,0) atual,
        (SELECT AVG(h.preco / h.quantidade) FROM historico_precos h WHERE h.ingrediente_id = i.id AND h.data < :de AND h.data >= :de90) media
      FROM ingredientes i WHERE i.confeitaria_id = @cid", ['de' => $de, 'de90' => $tresDe]) as $i) {
    if ($i['media'] && $i['atual'] && $i['atual'] > $i['media'] * 1.1)
      $aumentos[] = ['ingrediente' => $i['nome'], 'preco_atual_unidade' => round((float)$i['atual'], 4), 'media_anterior' => round((float)$i['media'], 4), 'aumento' => round($i['atual'] / $i['media'] - 1, 4), 'unidade' => $i['unidade']];
  }
  usort($aumentos, fn($a, $b) => $b['aumento'] <=> $a['aumento']);

  // Vendas, custo dos produtos vendidos e margem de contribuição (pedidos entregues)
  $vendas = Db::um("SELECT COALESCE(SUM(total),0) faturamento, COALESCE(SUM(custo_produtos),0) cmv, COALESCE(SUM(valor_taxas),0) taxas, count(*) pedidos
      FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);
  $fat = (float)$vendas['faturamento']; $cmv = (float)$vendas['cmv']; $taxas = (float)$vendas['taxas'];
  $margemContrib = $fat - $cmv - $taxas;
  $produtos = [];
  foreach (Db::todos("SELECT nome, preco_venda, custo_unitario FROM produtos WHERE confeitaria_id = @cid AND status = 'ativo' AND preco_venda > 0") as $p) {
    $mg = ((float)$p['preco_venda'] - (float)$p['custo_unitario']) / (float)$p['preco_venda'];
    $produtos[] = ['produto' => $p['nome'], 'preco' => (float)$p['preco_venda'], 'custo' => round((float)$p['custo_unitario'], 4), 'margem' => round($mg, 4)];
  }
  usort($produtos, fn($a, $b) => $a['margem'] <=> $b['margem']);
  $margemBaixa = array_values(array_filter($produtos, fn($p) => $p['margem'] < 0.4));

  // Desperdícios: perdas e avarias de produtos prontos (a custo) e de ingredientes
  $perdasProd = (float)Db::valor("SELECT COALESCE(SUM(ABS(m.quantidade) * p.custo_unitario),0) FROM movimentacoes_produtos m JOIN produtos p ON p.id = m.produto_id
      WHERE m.confeitaria_id = @cid AND m.tipo IN ('perda','avaria') AND m.created_at BETWEEN :de AND :ate", ['de' => $de . ' 00:00:00', 'ate' => $ate . ' 23:59:59']);
  $perdasIng = (float)Db::valor("SELECT COALESCE(SUM(ABS(m.quantidade) * COALESCE(m.custo_unitario, i.preco_compra / NULLIF(i.quantidade_compra,0))),0)
      FROM movimentacoes_estoque m JOIN ingredientes i ON i.id = m.ingrediente_id WHERE m.confeitaria_id = @cid AND m.tipo IN ('perda','descarte') AND m.data BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);

  // Previsão dos próximos 30 dias: entradas pela média diária dos últimos 60 dias; saídas = contas já lançadas a vencer
  $hoje = hojeSP();
  $mediaDiaria = (float)Db::valor("SELECT COALESCE(SUM(valor),0) / 60 FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data BETWEEN :d AND :h", ['d' => addDias($hoje, -60), 'h' => $hoje]);
  $aPagar = (float)Db::valor("SELECT COALESCE(SUM(valor),0) FROM despesas WHERE confeitaria_id = @cid AND status IN ('pendente','atrasado') AND data_vencimento BETWEEN :h AND :f", ['h' => $hoje, 'f' => addDias($hoje, 30)]);
  $atrasadas = Db::um("SELECT count(*) n, COALESCE(SUM(valor),0) v FROM despesas WHERE confeitaria_id = @cid AND status IN ('pendente','atrasado') AND data_vencimento < :h", ['h' => $hoje]);
  $previsao = ['entradas_previstas' => round($mediaDiaria * 30, 2), 'saidas_previstas' => round($aPagar, 2), 'saldo_previsto' => round($mediaDiaria * 30 - $aPagar, 2),
    'base' => 'média diária de entradas dos últimos 60 dias × 30 e contas já lançadas que vencem nos próximos 30 dias'];

  // Distribuição recomendada do orçamento: participação histórica de cada grupo, reduzindo 10% os grupos em excesso
  $baseOrc = []; $somaHist = array_sum($mediaHist) ?: $total;
  foreach ($grupos as $g) $baseOrc[$g['grupo']] = $somaHist > 0 ? (($mediaHist[$g['grupo']] ?? 0) ?: $g['valor']) : $g['valor'];
  $excGrupos = array_column($excessos, 'grupo');
  foreach ($excGrupos as $g) if (isset($baseOrc[$g])) $baseOrc[$g] *= 0.9;
  $somaOrc = array_sum($baseOrc);
  $orcamento = [];
  foreach ($baseOrc as $g => $v) $orcamento[] = ['grupo' => $g, 'nome' => iaFinNomeGrupo($g), 'percentual' => $somaOrc > 0 ? round($v / $somaOrc, 4) : 0, 'valor_sugerido' => round($v, 2)];
  usort($orcamento, fn($a, $b) => $b['percentual'] <=> $a['percentual']);

  // Sugestões de classificação: despesas em categorias genéricas que a regra consegue identificar
  $classificacoes = [];
  foreach ($despesas as $d) {
    if (!preg_match('/^(outras|outros|diversos|geral|sem categoria)/i', (string)$d['categoria'])) continue;
    $g = iaFinGrupo('', (string)$d['descricao']);
    if ($g !== 'outras') $classificacoes[] = ['despesa_id' => $d['id'], 'descricao' => $d['descricao'], 'categoria_atual' => $d['categoria'], 'grupo_sugerido' => $g, 'categoria_sugerida' => iaFinNomeGrupo($g), 'valor' => (float)$d['valor']];
  }

  // Inconsistências encontradas nos dados
  $inconsistencias = [];
  if ((int)$atrasadas['n'] > 0) $inconsistencias[] = sprintf('%d conta(s) vencida(s) ainda pendente(s), somando R$ %s.', $atrasadas['n'], number_format((float)$atrasadas['v'], 2, ',', '.'));
  $pagosSemData = (int)Db::valor("SELECT count(*) FROM despesas WHERE confeitaria_id = @cid AND status = 'pago' AND data_pagamento IS NULL");
  if ($pagosSemData) $inconsistencias[] = "$pagosSemData despesa(s) marcada(s) como paga(s) sem data de pagamento.";
  $semCusto = (int)Db::valor("SELECT count(*) FROM produtos WHERE confeitaria_id = @cid AND status = 'ativo' AND (custo_unitario IS NULL OR custo_unitario = 0)");
  if ($semCusto) $inconsistencias[] = "$semCusto produto(s) ativo(s) sem custo cadastrado: a margem deles não pode ser calculada.";
  $entregueSemEntrada = (int)Db::valor("SELECT count(*) FROM pedidos p WHERE p.confeitaria_id = @cid AND p.status = 'entregue' AND p.data BETWEEN :de AND :ate AND NOT EXISTS (SELECT 1 FROM entradas e WHERE e.pedido_id = p.id)", ['de' => $de, 'ate' => $ate]);
  if ($entregueSemEntrada) $inconsistencias[] = "$entregueSemEntrada pedido(s) entregue(s) sem entrada no financeiro.";

  // Recomendações objetivas (regras) — a IA, se configurada, complementa com a leitura do conjunto
  $rec = [];
  foreach ($excessos as $e) $rec[] = sprintf('%s está %s%% acima da média recente (R$ %s a mais): revise os lançamentos e renegocie se possível.', $e['nome'], number_format($e['percentual'] * 100, 0), number_format($e['acima'], 2, ',', '.'));
  foreach (array_slice($aumentos, 0, 3) as $a) $rec[] = sprintf('O preço de %s subiu %s%%: compare fornecedores ou ajuste o preço dos produtos que o usam.', $a['ingrediente'], number_format($a['aumento'] * 100, 0));
  foreach (array_slice($margemBaixa, 0, 3) as $p) $rec[] = sprintf('%s tem margem de %s%% (preço R$ %s, custo R$ %s): revise o preço ou a ficha técnica.', $p['produto'], number_format($p['margem'] * 100, 0), number_format($p['preco'], 2, ',', '.'), number_format($p['custo'], 2, ',', '.'));
  if ($perdasProd + $perdasIng > 0) $rec[] = sprintf('Desperdício de R$ %s no período (produtos prontos R$ %s, ingredientes R$ %s): ajuste a produção à demanda e acompanhe validades.', number_format($perdasProd + $perdasIng, 2, ',', '.'), number_format($perdasProd, 2, ',', '.'), number_format($perdasIng, 2, ',', '.'));
  if ($previsao['saldo_previsto'] < 0) $rec[] = sprintf('A previsão para os próximos 30 dias é de saldo negativo (R$ %s): antecipe recebimentos ou adie despesas não essenciais.', number_format($previsao['saldo_previsto'], 2, ',', '.'));

  return [
    'periodo' => ['de' => $de, 'ate' => $ate, 'dias' => $dias, 'anterior' => ['de' => $antDe, 'ate' => $antAte]],
    'resumo' => ['entradas' => round($receitas, 2), 'entradas_periodo_anterior' => round($receitasAnt, 2), 'despesas' => round($total, 2), 'despesas_pagas' => round($pagas, 2),
      'despesas_pendentes' => round($pendentes, 2), 'resultado' => round($receitas - $total, 2)],
    'vendas' => ['faturamento' => round($fat, 2), 'pedidos' => (int)$vendas['pedidos'], 'custo_produtos' => round($cmv, 2), 'taxas' => round($taxas, 2),
      'margem_contribuicao' => round($margemContrib, 2), 'margem_contribuicao_percentual' => $fat > 0 ? round($margemContrib / $fat, 4) : null],
    'grupos' => $grupos, 'por_categoria' => array_map(fn($k, $v) => ['categoria' => $k, 'valor' => round($v, 2)], array_keys($porCategoria), $porCategoria),
    'excessos' => $excessos, 'fornecedores' => array_map(fn($f) => ['nome' => $f['nome'], 'total' => round((float)$f['total'], 2), 'compras' => (int)$f['compras']], $fornecedores),
    'aumentos_preco' => array_slice($aumentos, 0, 10), 'margens_produtos' => array_slice($produtos, 0, 20), 'margem_baixa' => $margemBaixa,
    'desperdicio' => ['produtos' => round($perdasProd, 2), 'ingredientes' => round($perdasIng, 2), 'total' => round($perdasProd + $perdasIng, 2)],
    'previsao_30_dias' => $previsao, 'orcamento_recomendado' => $orcamento, 'classificacoes_sugeridas' => $classificacoes,
    'inconsistencias' => $inconsistencias, 'recomendacoes' => $rec,
  ];
}

/** Tarefa "analise": calcula, guarda e (com IA configurada) acrescenta a leitura do modelo. Vai para a auditora. */
function iaFinTarefaAnalise(array $t, array $d): array {
  $cid = $d['confeitaria'];
  if (!iaPode($cid, 'financeira', 'ler_financeiro')) return ['status' => 'falhou', 'resumo' => 'Sem permissão para ler o financeiro.'];
  $de = dataValida($d['de'] ?? null) ? $d['de'] : inicioMes(hojeSP());
  $ate = dataValida($d['ate'] ?? null) ? $d['ate'] : hojeSP();
  $a = iaFinAnalisar($de, $ate);
  $foco = $d['foco'] ?? 'geral';
  $a['leitura_ia'] = null;
  if (IA::configurada()) {
    try {
      $r = IA::chamar(['system' => "Você é a IA Financeira de uma confeitaria artesanal brasileira. Recebe números já calculados pelo sistema (exatos) e escreve, em português do Brasil, uma leitura objetiva para a dona do negócio: o que chama atenção, riscos e de 3 a 6 recomendações práticas e priorizadas. Use SOMENTE os números fornecidos; não invente valores nem fornecedores. Nunca recomende pagar, transferir ou contratar sem aprovação: apenas sugira. Valores em R\$ com vírgula decimal. Máximo de 250 palavras." . ($foco === 'reduzir_custos' ? ' Foque em oportunidades de reduzir custos, com estimativa de economia baseada nos números.' : ''),
        'messages' => [['role' => 'user', 'content' => json_encode($a, JSON_UNESCAPED_UNICODE)]], 'max_tokens' => 4000, 'effort' => 'medium'], $cid, 'financeira', $t['id']);
      $a['leitura_ia'] = IA::texto($r);
    } catch (IANaoConfigurada|IAOrcamentoEsgotado|IAErro $e) { $a['aviso_ia'] = $e->getMessage(); }
  } else $a['aviso_ia'] = IA::situacao()['mensagem'];

  // Aplicação automática de classificação só com permissão explícita (desligada por padrão)
  $aplicadas = 0;
  if ($a['classificacoes_sugeridas'] && iaPode($cid, 'financeira', 'aplicar_classificacao')) {
    foreach ($a['classificacoes_sugeridas'] as $c) {
      Db::exec('UPDATE despesas SET categoria = :c WHERE id = :id AND confeitaria_id = @cid', ['c' => $c['categoria_sugerida'], 'id' => $c['despesa_id']]);
      $aplicadas++;
    }
    iaLog($cid, 'financeira', 'classificacao_aplicada', "$aplicadas despesa(s) reclassificada(s) com a permissão \"aplicar classificação\".", $t['id'], true);
  }
  $a['classificacoes_aplicadas'] = $aplicadas;
  iaLog($cid, 'financeira', 'analise', sprintf('Período %s a %s: despesas R$ %.2f, entradas R$ %.2f, %d excesso(s), %d recomendação(ões).', dataBR($de), dataBR($ate), $a['resumo']['despesas'], $a['resumo']['entradas'], count($a['excessos']), count($a['recomendacoes'])), $t['id'], true);
  $res = sprintf('Análise de %s a %s: entradas R$ %s, despesas R$ %s, resultado R$ %s. %d gasto(s) acima da média, %d recomendação(ões).',
    dataBR($de), dataBR($ate), number_format($a['resumo']['entradas'], 2, ',', '.'), number_format($a['resumo']['despesas'], 2, ',', '.'), number_format($a['resumo']['resultado'], 2, ',', '.'), count($a['excessos']), count($a['recomendacoes']));
  return ['status' => 'aguardando_auditoria', 'resumo' => $res, 'resultado' => $a];
}
