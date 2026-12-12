<?php
/**
 * Financeiro completo (administrador): entradas, saídas, vendas, cancelamentos, estornos, taxas,
 * custos de produção e entrega, lucro bruto e lucro líquido, com filtros por dia, semana, mês ou período.
 * Reaproveita o cálculo de resultado já existente (analise.php) para não haver duas regras diferentes.
 */
declare(strict_types=1);

Rotas::get('/financeiro/completo', function () {
  exigirPapel('admin');
  [$de, $ate] = periodo();
  $passo = in_array(Req::q('agrupar'), ['dia', 'semana', 'mes'], true) ? Req::q('agrupar') : (diasEntre($de, $ate) > 62 ? 'mes' : 'dia');
  $p = ['de' => $de, 'ate' => $ate];
  $passoInterno = ['dia' => 'day', 'semana' => 'week', 'mes' => 'month'][$passo];
  $res = resultado($de, $ate);

  $entradas = Db::todos("SELECT categoria, status, count(*) qtd, sum(valor) total FROM entradas
                          WHERE confeitaria_id = @cid AND data BETWEEN :de AND :ate GROUP BY categoria, status ORDER BY categoria, status", $p);
  $saidas = Db::todos("SELECT categoria, status, count(*) qtd, sum(valor) total FROM despesas
                        WHERE confeitaria_id = @cid AND data_vencimento BETWEEN :de AND :ate GROUP BY categoria, status ORDER BY categoria, status", $p);
  $somar = function (array $l, array $status) { $s = '0'; foreach ($l as $x) if (in_array($x['status'], $status, true)) $s = d_add($s, $x['total']); return m2($s); };

  $vendas = Db::um("SELECT count(*) qtd, COALESCE(sum(subtotal + taxa_entrega),0) bruto, COALESCE(sum(desconto),0) descontos, COALESCE(sum(total),0) liquido,
                           COALESCE(sum(taxa_entrega),0) entregas, COALESCE(sum(valor_taxas),0) taxas, COALESCE(sum(custo_produtos),0) custo
                      FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de AND :ate", $p);
  $porCanal = Db::todos("SELECT canal, count(*) qtd, sum(total) total FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de AND :ate GROUP BY canal ORDER BY total DESC", $p);
  $porForma = Db::todos("SELECT COALESCE(forma_pagamento,'não informado') forma, count(*) qtd, sum(total) total, sum(valor_taxas) taxas FROM pedidos
                          WHERE confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de AND :ate GROUP BY COALESCE(forma_pagamento,'não informado') ORDER BY total DESC", $p);
  $porVendedor = Db::todos("SELECT COALESCE(u.nome,'Sem vendedor (pedidos)') vendedor, count(*) qtd, sum(pe.total) total FROM pedidos pe LEFT JOIN usuarios u ON u.id = pe.vendedor_id
                             WHERE pe.confeitaria_id = @cid AND pe.status = 'entregue' AND pe.data BETWEEN :de AND :ate GROUP BY u.nome ORDER BY total DESC", $p);
  $canc = Db::um('SELECT count(*) qtd, COALESCE(sum(valor_original),0) valor, COALESCE(sum(valor_estornado),0) estornado
                    FROM cancelamentos WHERE confeitaria_id = @cid AND ' . dataLocal('created_at') . ' BETWEEN :de AND :ate', $p);
  $producao = Db::um("SELECT count(*) qtd, COALESCE(sum(custo_real),0) custo, COALESCE(sum(perdas),0) perdas FROM producoes
                       WHERE confeitaria_id = @cid AND status = 'concluida' AND " . dataLocal('conclusao_em') . ' BETWEEN :de AND :ate', $p);
  $custoEntrega = Db::valor("SELECT COALESCE(sum(valor),0) FROM despesas WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data_vencimento BETWEEN :de AND :ate
                              AND (categoria LIKE '%ntrega%' OR categoria LIKE '%otoboy%' OR categoria LIKE '%rete%')", $p);
  $perdasProdutos = Db::valor("SELECT COALESCE(sum(-m.quantidade * pr.custo_unitario),0) FROM movimentacoes_produtos m JOIN produtos pr ON pr.id = m.produto_id
                                WHERE m.confeitaria_id = @cid AND m.tipo IN ('perda','avaria') AND " . dataLocal('m.created_at') . ' BETWEEN :de AND :ate', $p);

  // Série: entradas (recebidas/a receber) × saídas (pagas/pendentes) por intervalo
  $serie = [];
  for ($d = truncarData($de, $passoInterno); $d <= $ate; $d = proximoIntervalo($d, $passoInterno)) $serie[$d] = ['inicio' => $d, 'entradas' => 0.0, 'saidas' => 0.0];
  foreach (Db::todos("SELECT data, sum(valor) v FROM entradas WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data BETWEEN :de AND :ate GROUP BY data", $p) as $x) {
    $k = truncarData($x['data'], $passoInterno); if (isset($serie[$k])) $serie[$k]['entradas'] += $x['v'];
  }
  foreach (Db::todos("SELECT data_vencimento d, sum(valor) v FROM despesas WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data_vencimento BETWEEN :de AND :ate GROUP BY data_vencimento", $p) as $x) {
    $k = truncarData($x['d'], $passoInterno); if (isset($serie[$k])) $serie[$k]['saidas'] += $x['v'];
  }
  $serie = array_map(fn($s) => $s + ['saldo' => round($s['entradas'] - $s['saidas'], 2)], array_values($serie));

  return [
    'periodo' => ['de' => $de, 'ate' => $ate, 'agrupar' => $passo],
    'totais' => [
      'entradas_recebidas' => $somar($entradas, ['recebido']), 'entradas_a_receber' => $somar($entradas, ['a_receber']), 'entradas_canceladas' => $somar($entradas, ['cancelado']),
      'saidas_pagas' => $somar($saidas, ['pago']), 'saidas_pendentes' => $somar($saidas, ['pendente', 'atrasado']),
      'vendas_quantidade' => (int)$vendas['qtd'], 'vendas_bruto' => m2($vendas['bruto']), 'descontos' => m2($vendas['descontos']), 'vendas_liquido' => m2($vendas['liquido']),
      'taxas' => m2($vendas['taxas']), 'receita_entregas' => m2($vendas['entregas']),
      'cancelamentos_quantidade' => (int)$canc['qtd'], 'cancelamentos_valor' => m2($canc['valor']), 'estornos' => m2($canc['estornado']),
      'custo_produtos_vendidos' => m2($vendas['custo']), 'custo_producao' => m2($producao['custo']), 'producoes_concluidas' => (int)$producao['qtd'],
      'custo_entregas' => m2($custoEntrega), 'perdas_produtos' => m2($perdasProdutos),
      'lucro_bruto' => $res['margem_contribuicao'], 'custos_fixos' => $res['custos_fixos'], 'impostos' => $res['impostos'], 'lucro_liquido' => $res['resultado_final'],
    ],
    'explicacao' => [
      'lucro_bruto' => 'Receita líquida − custo dos produtos vendidos − taxas (margem de contribuição).',
      'lucro_liquido' => 'Lucro bruto − custos fixos − impostos.',
      'custo_producao' => 'Custo real das produções concluídas no período (já está dentro do custo dos produtos quando vendidos; mostrado para acompanhamento).',
      'estornos' => 'Valores devolvidos a clientes em cancelamentos. As entradas da venda cancelada deixam de contar no faturamento.',
    ],
    'resultado' => $res,
    'entradas' => array_map(fn($x) => $x + ['total' => m2($x['total'])], $entradas),
    'saidas' => array_map(fn($x) => $x + ['total' => m2($x['total'])], $saidas),
    'por_canal' => $porCanal, 'por_forma' => $porForma, 'por_vendedor' => $porVendedor,
    'serie' => $serie,
  ];
});
