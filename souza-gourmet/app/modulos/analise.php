<?php
/**
 * Inteligência do negócio: indicadores, resultado, fluxo de caixa, alertas, metas e relatórios.
 * Tudo calculado a partir dos registros existentes — nenhum número é inventado.
 */
declare(strict_types=1);

/** Datas/horas gravadas em UTC convertidas para a data local de São Paulo (sem horário de verão desde 2019). */
function dataLocal(string $col): string { return "DATE(CONVERT_TZ($col, '+00:00', '-03:00'))"; }
function brl(float $v): string { return number_format($v, 2, ',', ''); }
function pct1(float $v): string { return number_format($v * 100, 1, '.', ''); }
function pct0(float $v): string { return number_format($v * 100, 0, '.', ''); }
/** Formata quantidade como o JavaScript faria (sem zeros desnecessários). */
function qtd(mixed $v): string { $f = n($v); return $f == floor($f) && abs($f) < 1e15 ? (string)(int)$f : rtrim(rtrim(sprintf('%.6F', $f), '0'), '.'); }

const VR = '(SELECT * FROM vendas_realizadas WHERE confeitaria_id = @cid)';

// ===================================================================== VENDAS
function resumoVendas(string $de, string $ate): array {
  $r = Db::um(
    'SELECT COALESCE(sum(bruto),0) bruto, COALESCE(sum(desconto),0) desconto, COALESCE(sum(liquido),0) liquido,
            COALESCE(sum(custo),0) custo, COALESCE(sum(taxas),0) taxas, COALESCE(sum(taxa_entrega),0) taxa_entrega,
            count(pedido_id) pedidos, COALESCE(sum(CASE WHEN pedido_id IS NOT NULL THEN liquido END),0) liquido_pedidos,
            count(entrada_id) vendas_avulsas, COALESCE(sum(CASE WHEN custo_conhecido = 0 THEN liquido END),0) sem_custo
       FROM ' . VR . ' v WHERE data BETWEEN :de AND :ate', ['de' => $de, 'ate' => $ate]);
  $pedidos = (int)$r['pedidos'];
  $abertos = Db::um("SELECT count(*) qtd, COALESCE(sum(total),0) valor FROM pedidos WHERE confeitaria_id = @cid AND status NOT IN ('entregue','cancelado') AND data BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);
  $cancel = Db::um("SELECT count(*) qtd, COALESCE(sum(total),0) valor FROM pedidos WHERE confeitaria_id = @cid AND status = 'cancelado' AND data BETWEEN :de AND :ate", ['de' => $de, 'ate' => $ate]);
  return [
    'faturamento' => m2($r['liquido']),
    'faturamento_bruto' => m2($r['bruto']),
    'descontos' => m2($r['desconto']),
    'custo_produtos' => m2($r['custo']),
    'taxas' => m2($r['taxas']),
    'taxa_entrega' => m2($r['taxa_entrega']),
    'custos_variaveis' => m2(d_add($r['custo'], $r['taxas'])),
    'margem_contribuicao' => m2(d_sub(d_sub($r['liquido'], $r['custo']), $r['taxas'])),
    'pedidos' => $pedidos,
    'vendas_avulsas' => (int)$r['vendas_avulsas'],
    'ticket_medio' => $pedidos > 0 ? m2(d_div($r['liquido_pedidos'], $pedidos)) : 0,
    'vendas_sem_custo' => m2($r['sem_custo']),
    'pedidos_abertos' => (int)$abertos['qtd'], 'valor_aberto' => m2($abertos['valor']),
    'pedidos_cancelados' => (int)$cancel['qtd'], 'valor_cancelado' => m2($cancel['valor']),
  ];
}

// ===================================================================== RESULTADO (DRE simplificada)
function resultado(string $de, string $ate): array {
  $v = resumoVendas($de, $ate);
  $c = configConfeitaria();
  $desp = Db::todos(
    "SELECT COALESCE(c.grupo, 'fixo') grupo, d.categoria, sum(d.valor) total, sum(CASE WHEN d.status IN ('pendente','atrasado') THEN 1 ELSE 0 END) pendentes
       FROM despesas d LEFT JOIN categorias c ON c.confeitaria_id = d.confeitaria_id AND c.tipo = 'despesa' AND c.nome = d.categoria
      WHERE d.confeitaria_id = @cid AND d.status <> 'cancelado' AND d.data_vencimento BETWEEN :de AND :ate GROUP BY COALESCE(c.grupo, 'fixo'), d.categoria",
    ['de' => $de, 'ate' => $ate]);
  $soma = function (string $g) use ($desp) { $s = '0'; foreach ($desp as $x) if ($x['grupo'] === $g) $s = d_add($s, $x['total']); return $s; };
  $reembolsos = $soma('deducao');
  $fixos = $soma('fixo');
  $impostosReg = $soma('imposto');
  $receitaLiquida = d_sub($v['faturamento'], $reembolsos);
  $impostoEstimado = d_cmp($impostosReg, 0) === 0 && d_cmp($c['imposto_percentual'], 0) > 0 ? d_mul($receitaLiquida, $c['imposto_percentual']) : '0';
  $margem = d_sub($receitaLiquida, $v['custos_variaveis']);
  $operacional = d_sub($margem, $fixos);
  $impostos = d_add($impostosReg, $impostoEstimado);
  $pendentes = array_sum(array_map(fn($x) => (int)$x['pendentes'], $desp));
  $avisos = [];
  if ($pendentes > 0) $avisos[] = "$pendentes despesa(s) do período ainda pendente(s) — já incluídas pelo valor previsto.";
  if ($v['vendas_sem_custo'] > 0) $avisos[] = 'Há vendas avulsas sem custo de produção conhecido; a margem pode estar superestimada.';
  if (d_cmp($fixos, 0) === 0) $avisos[] = 'Nenhum custo fixo (energia, gás, internet…) registrado no período: o resultado pode estar superestimado.';
  if (d_cmp($impostoEstimado, 0) > 0) $avisos[] = 'Impostos estimados em ' . number_format(n($c['imposto_percentual']) * 100, 2, '.', '') . '% da receita (configuração), pois nenhum imposto foi lançado.';
  if (d_cmp($impostosReg, 0) === 0 && d_cmp($c['imposto_percentual'], 0) === 0) $avisos[] = 'Nenhum imposto registrado ou configurado.';
  return [
    'periodo' => ['de' => $de, 'ate' => $ate],
    'faturamento_bruto' => $v['faturamento_bruto'],
    'descontos' => $v['descontos'],
    'reembolsos' => m2($reembolsos),
    'receita_liquida' => m2($receitaLiquida),
    'custo_produtos' => $v['custo_produtos'],
    'taxas' => $v['taxas'],
    'custos_variaveis' => $v['custos_variaveis'],
    'margem_contribuicao' => m2($margem),
    'margem_percentual' => d_cmp($receitaLiquida, 0) > 0 ? f(d_div($margem, $receitaLiquida), 4) : null,
    'custos_fixos' => m2($fixos),
    'resultado_operacional' => m2($operacional),
    'impostos' => m2($impostos),
    'impostos_estimados' => d_cmp($impostoEstimado, 0) > 0,
    'resultado_final' => m2(d_sub($operacional, $impostos)),
    'compras_estoque' => m2($soma('estoque')),
    'investimentos' => m2($soma('investimento')),
    'estimado' => count($avisos) > 0,
    'avisos' => $avisos,
    'despesas_por_grupo' => array_map(fn($x) => ['grupo' => $x['grupo'], 'categoria' => $x['categoria'], 'total' => m2($x['total'])], $desp),
  ];
}

// ===================================================================== FLUXO DE CAIXA
function fluxoCaixa(string $de, string $ate): array {
  $c = configConfeitaria();
  $p = ['de' => $de, 'ate' => $ate];
  $antes = Db::um(
    "SELECT (SELECT COALESCE(sum(valor),0) FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data < :de) e,
            (SELECT COALESCE(sum(valor),0) FROM despesas WHERE confeitaria_id = @cid AND status = 'pago' AND data_pagamento < :de2) s", ['de' => $de, 'de2' => $de]);
  $saldoInicial = d_sub(d_add($c['saldo_inicial'], $antes['e']), $antes['s']);
  $ent = Db::todos("SELECT categoria, sum(valor) total FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data BETWEEN :de AND :ate GROUP BY categoria ORDER BY total DESC", $p);
  $sai = Db::todos("SELECT categoria, sum(valor) total FROM despesas WHERE confeitaria_id = @cid AND status = 'pago' AND data_pagamento BETWEEN :de AND :ate GROUP BY categoria ORDER BY total DESC", $p);
  $entradas = array_reduce($ent, fn($s, $x) => d_add($s, $x['total']), '0');
  $saidas = array_reduce($sai, fn($s, $x) => d_add($s, $x['total']), '0');
  $porDiaE = []; $porDiaS = [];
  foreach (Db::todos("SELECT data d, sum(valor) v FROM entradas WHERE confeitaria_id = @cid AND status = 'recebido' AND data BETWEEN :de AND :ate GROUP BY data", $p) as $x) $porDiaE[$x['d']] = $x['v'];
  foreach (Db::todos("SELECT data_pagamento d, sum(valor) v FROM despesas WHERE confeitaria_id = @cid AND status = 'pago' AND data_pagamento BETWEEN :de AND :ate GROUP BY data_pagamento", $p) as $x) $porDiaS[$x['d']] = $x['v'];
  $saldo = $saldoInicial;
  $serie = [];
  for ($d = $de; $d <= $ate; $d = addDias($d, 1)) {
    $e = $porDiaE[$d] ?? 0; $s = $porDiaS[$d] ?? 0;
    $saldo = d_sub(d_add($saldo, $e), $s);
    $serie[] = ['data' => $d, 'entradas' => m2($e), 'saidas' => m2($s), 'saldo' => m2($saldo)];
  }
  $pagar = Db::todos(
    "SELECT d.id, d.descricao, d.categoria, d.valor, d.data_vencimento, d.status, f.nome fornecedor_nome FROM despesas d LEFT JOIN fornecedores f ON f.id = d.fornecedor_id
      WHERE d.confeitaria_id = @cid AND d.status IN ('pendente','atrasado') ORDER BY d.data_vencimento");
  $receber = Db::todos(
    "SELECT e.id, e.descricao, e.categoria, e.valor, e.data, p.numero pedido_numero, p.id pedido_id FROM entradas e LEFT JOIN pedidos p ON p.id = e.pedido_id
      WHERE e.confeitaria_id = @cid AND e.status = 'a_receber' ORDER BY e.data");
  return [
    'periodo' => ['de' => $de, 'ate' => $ate],
    'saldo_inicial' => m2($saldoInicial),
    'entradas' => m2($entradas),
    'saidas' => m2($saidas),
    'saldo_final' => m2(d_sub(d_add($saldoInicial, $entradas), $saidas)),
    'entradas_por_categoria' => array_map(fn($x) => ['categoria' => $x['categoria'], 'total' => m2($x['total'])], $ent),
    'saidas_por_categoria' => array_map(fn($x) => ['categoria' => $x['categoria'], 'total' => m2($x['total'])], $sai),
    'serie' => $serie,
    'contas_pagar' => $pagar, 'total_pagar' => m2(array_reduce($pagar, fn($s, $x) => d_add($s, $x['valor']), '0')),
    'contas_receber' => $receber, 'total_receber' => m2(array_reduce($receber, fn($s, $x) => d_add($s, $x['valor']), '0')),
  ];
}

// ===================================================================== SÉRIES E RANKINGS
/** Início do intervalo (dia, semana iniciando na segunda, mês) que contém a data. */
function truncarData(string $d, string $passo): string {
  return match ($passo) { 'week' => inicioSemana($d), 'month' => inicioMes($d), default => $d };
}
function proximoIntervalo(string $d, string $passo): string {
  return match ($passo) { 'week' => addDias($d, 7), 'month' => inicioMes(addDias(fimMes($d), 1)), default => addDias($d, 1) };
}

function serieVendas(string $de, string $ate, string $passo): array {
  $p = ['de' => $de, 'ate' => $ate];
  $baldes = [];
  for ($b = truncarData($de, $passo); $b <= $ate; $b = proximoIntervalo($b, $passo)) {
    $baldes[$b] = ['fat' => '0', 'cv' => '0', 'ped' => 0, 'lp' => '0', 'desp' => '0', 'fixos' => '0'];
  }
  $vendas = Db::todos(
    'SELECT data, COALESCE(sum(liquido),0) fat, COALESCE(sum(custo + taxas),0) cv, count(pedido_id) ped,
            COALESCE(sum(CASE WHEN pedido_id IS NOT NULL THEN liquido END),0) lp
       FROM ' . VR . ' v WHERE data BETWEEN :de AND :ate GROUP BY data', $p);
  foreach ($vendas as $v) {
    $k = truncarData($v['data'], $passo);
    if (!isset($baldes[$k])) continue;
    $baldes[$k]['fat'] = d_add($baldes[$k]['fat'], $v['fat']);
    $baldes[$k]['cv'] = d_add($baldes[$k]['cv'], $v['cv']);
    $baldes[$k]['ped'] += (int)$v['ped'];
    $baldes[$k]['lp'] = d_add($baldes[$k]['lp'], $v['lp']);
  }
  $desp = Db::todos(
    "SELECT d.data_vencimento data, sum(d.valor) total,
            COALESCE(sum(CASE WHEN COALESCE(c.grupo,'fixo') IN ('fixo','imposto','deducao') THEN d.valor END),0) fixos
       FROM despesas d LEFT JOIN categorias c ON c.confeitaria_id = d.confeitaria_id AND c.tipo = 'despesa' AND c.nome = d.categoria
      WHERE d.confeitaria_id = @cid AND d.status <> 'cancelado' AND d.data_vencimento BETWEEN :de AND :ate GROUP BY d.data_vencimento", $p);
  foreach ($desp as $x) {
    $k = truncarData($x['data'], $passo);
    if (!isset($baldes[$k])) continue;
    $baldes[$k]['desp'] = d_add($baldes[$k]['desp'], $x['total']);
    $baldes[$k]['fixos'] = d_add($baldes[$k]['fixos'], $x['fixos']);
  }
  $out = [];
  foreach ($baldes as $ini => $b) {
    $mc = d_sub($b['fat'], $b['cv']);
    $out[] = [
      'inicio' => $ini, 'faturamento' => m2($b['fat']), 'custos_variaveis' => m2($b['cv']), 'margem_contribuicao' => m2($mc),
      'despesas' => m2($b['desp']), 'lucro_estimado' => m2(d_sub($mc, $b['fixos'])), 'pedidos' => $b['ped'],
      'ticket_medio' => $b['ped'] > 0 ? m2(d_div($b['lp'], $b['ped'])) : 0,
    ];
  }
  return $out;
}

function rankingProdutos(string $de, string $ate): array {
  $rows = Db::todos(
    "SELECT pr.id, COALESCE(pr.nome, ip.descricao) nome,
            sum(ip.quantidade) quantidade, sum(ip.subtotal) faturamento, sum(ip.custo_unitario * ip.quantidade) custo,
            sum(ip.subtotal * (p.taxa_plataforma_percentual + p.taxa_pagamento_percentual)) taxas
       FROM itens_pedido ip JOIN pedidos p ON p.id = ip.pedido_id LEFT JOIN produtos pr ON pr.id = ip.produto_id
      WHERE p.confeitaria_id = @cid AND p.status = 'entregue' AND p.data BETWEEN :de AND :ate
      GROUP BY pr.id, COALESCE(pr.nome, ip.descricao) ORDER BY faturamento DESC", ['de' => $de, 'ate' => $ate]);
  return array_map(function ($r) {
    $mc = d_sub(d_sub($r['faturamento'], $r['custo']), $r['taxas']);
    return [
      'produto_id' => $r['id'], 'nome' => $r['nome'], 'quantidade' => n($r['quantidade']), 'faturamento' => m2($r['faturamento']), 'custo' => m2($r['custo']),
      'margem_contribuicao' => m2($mc), 'margem_percentual' => d_cmp($r['faturamento'], 0) > 0 ? f(d_div($mc, $r['faturamento']), 4) : null,
    ];
  }, $rows);
}

function despesasPorCategoria(string $de, string $ate): array {
  return array_map(fn($r) => ['categoria' => $r['categoria'], 'total' => m2($r['total']), 'pago' => m2($r['pago'])], Db::todos(
    "SELECT categoria, sum(valor) total, sum(CASE WHEN status = 'pago' THEN valor END) pago FROM despesas
      WHERE confeitaria_id = @cid AND status <> 'cancelado' AND data_vencimento BETWEEN :de AND :ate GROUP BY categoria ORDER BY total DESC", ['de' => $de, 'ate' => $ate]));
}

// ===================================================================== MARGENS DE PRODUTOS
function margensProdutos(): array {
  $c = configConfeitaria();
  $taxas = d_add(d_add($c['taxa_plataforma_padrao'], $c['taxa_pagamento_padrao']), $c['imposto_percentual']);
  $meta = n($c['meta_margem_contribuicao']);
  return array_map(function ($p) use ($taxas, $meta) {
    $preco = num_str($p['preco_venda']);
    $mc = d_sub(d_sub($preco, $p['custo_unitario']), d_mul($preco, $taxas));
    $perc = d_cmp($preco, 0) > 0 ? (float)d_div($mc, $preco) : null;
    return [
      'id' => $p['id'], 'nome' => $p['nome'], 'status' => $p['status'], 'preco_venda' => m2($p['preco_venda']), 'custo_unitario' => n($p['custo_unitario']),
      'tem_ficha' => (bool)$p['receita_id'], 'margem_reais' => m2($mc), 'margem_percentual' => $perc, 'meta' => $meta,
      'abaixo_meta' => $perc !== null && $perc < $meta, 'sem_preco' => d_cmp($preco, 0) === 0,
    ];
  }, Db::todos("SELECT id, nome, preco_venda, custo_unitario, status, receita_id FROM produtos WHERE confeitaria_id = @cid AND status <> 'inativo' ORDER BY nome"));
}

// ===================================================================== ALERTAS (automações 6, 7, 8 e 11)
function atualizarAtrasadas(): void {
  Db::exec("UPDATE despesas SET status = 'atrasado' WHERE confeitaria_id = @cid AND status = 'pendente' AND data_vencimento < :h", ['h' => hojeSP()]);
}

function alertas(string $papel): array {
  atualizarAtrasadas();
  $c = configConfeitaria();
  $hoje = hojeSP();
  $limite = addDias($hoje, (int)$c['dias_alerta_validade']);
  $lista = [];
  $add = function (string $tipo, string $nivel, string $titulo, string $descricao, string $link) use (&$lista) {
    $lista[] = compact('tipo', 'nivel', 'titulo', 'descricao', 'link');
  };
  if ($papel !== 'visualizador') {
    foreach (Db::todos('SELECT nome, tipo, unidade, quantidade_atual, quantidade_minima FROM ingredientes
                         WHERE confeitaria_id = @cid AND ativo = 1 AND quantidade_atual <= quantidade_minima AND quantidade_minima > 0 ORDER BY nome') as $i) {
      $emb = $i['tipo'] === 'embalagem' || $i['tipo'] === 'etiqueta';
      $add($emb ? 'embalagem_fim' : 'estoque_baixo', n($i['quantidade_atual']) <= 0 ? 'alto' : 'medio',
        ($emb ? 'Embalagem próxima do fim' : 'Estoque baixo') . ': ' . $i['nome'],
        'Atual ' . qtd($i['quantidade_atual']) . " {$i['unidade']} · mínimo " . qtd($i['quantidade_minima']) . " {$i['unidade']}", '/estoque');
    }
    foreach (Db::todos('SELECT i.nome, i.unidade, l.lote, l.data_validade, l.quantidade_atual FROM lotes_estoque l JOIN ingredientes i ON i.id = l.ingrediente_id
                         WHERE l.confeitaria_id = @cid AND l.quantidade_atual > 0 AND l.data_validade IS NOT NULL AND l.data_validade <= :l ORDER BY l.data_validade', ['l' => $limite]) as $l) {
      $venc = $l['data_validade'] < $hoje;
      $add($venc ? 'vencido' : 'vencimento', $venc ? 'alto' : 'medio', ($venc ? 'Vencido' : 'Vence em breve') . ': ' . $l['nome'],
        'Lote ' . ($l['lote'] ?? 's/ nº') . ' · validade ' . dataBR($l['data_validade']) . ' · ' . qtd($l['quantidade_atual']) . ' ' . $l['unidade'] . ($venc ? ' — descarte e registre a perda' : ''), '/estoque');
    }
    // Ingredientes sem lote mas com validade cadastrada
    foreach (Db::todos('SELECT nome, data_validade FROM ingredientes i WHERE i.confeitaria_id = @cid AND ativo = 1 AND quantidade_atual > 0 AND data_validade IS NOT NULL AND data_validade <= :l
                          AND NOT EXISTS (SELECT 1 FROM lotes_estoque l WHERE l.ingrediente_id = i.id AND l.quantidade_atual > 0 AND l.data_validade IS NOT NULL)', ['l' => $limite]) as $l) {
      $venc = $l['data_validade'] < $hoje;
      $add($venc ? 'vencido' : 'vencimento', $venc ? 'alto' : 'medio', ($venc ? 'Vencido' : 'Vence em breve') . ': ' . $l['nome'], 'Validade ' . dataBR($l['data_validade']), '/estoque');
    }
    // Produtos sem quantidade suficiente para pedidos em aberto
    foreach (Db::todos("SELECT pr.nome, pr.estoque_pronto, sum(ip.quantidade) demanda FROM itens_pedido ip JOIN pedidos p ON p.id = ip.pedido_id JOIN produtos pr ON pr.id = ip.produto_id
                         WHERE p.confeitaria_id = @cid AND p.status IN ('recebido','confirmado','em_producao','pronto')
                         GROUP BY pr.id, pr.nome, pr.estoque_pronto HAVING sum(ip.quantidade) > pr.estoque_pronto") as $f) {
      $add('produto_insuficiente', 'medio', 'Produção necessária: ' . $f['nome'], 'Pedidos em aberto: ' . qtd($f['demanda']) . ' · prontos: ' . qtd($f['estoque_pronto']), '/producao');
    }
  }
  if ($papel === 'admin' || $papel === 'operador') {
    $at = Db::um("SELECT count(*) q, COALESCE(sum(valor),0) v FROM despesas WHERE confeitaria_id = @cid AND status = 'atrasado'");
    if ((int)$at['q'] > 0) $add('conta_vencida', 'alto', "{$at['q']} conta(s) vencida(s)", 'Total de R$ ' . brl(n($at['v'])) . ' em atraso', '/financeiro?aba=despesas');
    $prox = (int)Db::valor("SELECT count(*) FROM despesas WHERE confeitaria_id = @cid AND status = 'pendente' AND data_vencimento BETWEEN :a AND :b", ['a' => $hoje, 'b' => addDias($hoje, 3)]);
    if ($prox > 0) $add('conta_proxima', 'info', "$prox conta(s) vencem nos próximos 3 dias", 'Programe os pagamentos', '/financeiro?aba=despesas');
  }
  foreach (margensProdutos() as $m) {
    if ($m['status'] !== 'ativo') continue;
    if ($m['sem_preco']) $add('sem_preco', 'medio', 'Produto ativo sem preço: ' . $m['nome'], 'Defina o preço na precificação', '/precificacao');
    elseif ($m['abaixo_meta']) $add('margem_baixa', 'medio', 'Margem abaixo da meta: ' . $m['nome'], 'Margem ' . pct1($m['margem_percentual'] ?? 0) . '% · meta ' . pct0($m['meta']) . '%', '/precificacao');
  }
  // Lembrete de relatório semanal (automação 9 — quando não houver relatório da última semana fechada)
  $fim = fimSemanaFechada($hoje, (int)$c['dia_fechamento_semanal']);
  if (!Db::valor("SELECT 1 FROM relatorios WHERE confeitaria_id = @cid AND tipo = 'semanal' AND periodo_fim = :f", ['f' => $fim])) {
    $add('relatorio', 'info', 'Relatório semanal disponível para gerar', 'Semana ' . dataBR(addDias($fim, -6)) . ' a ' . dataBR($fim), '/relatorios');
  }
  return $lista;
}

/** Última semana já encerrada considerando o dia de fechamento (0 = domingo). */
function fimSemanaFechada(string $hoje, int $diaFechamento): string {
  $delta = (diaSemana($hoje) - $diaFechamento + 7) % 7;
  if ($delta === 0) $delta = 7; // o dia de fechamento atual ainda não terminou
  return addDias($hoje, -$delta);
}

// ===================================================================== METAS (automação 12)
function progressoMetas(): array {
  $metas = Db::todos('SELECT m.*, p.nome produto_nome FROM metas m LEFT JOIN produtos p ON p.id = m.produto_id WHERE m.confeitaria_id = @cid ORDER BY m.data_fim DESC');
  $hoje = hojeSP();
  $out = [];
  foreach ($metas as $m) {
    $de = $m['data_inicio']; $ate = $m['data_fim'];
    $p = ['de' => $de, 'ate' => $ate];
    $reduzir = false;
    $unidade = 'quantidade';
    switch ($m['tipo']) {
      case 'faturamento': $atual = resumoVendas($de, $ate)['faturamento']; $unidade = 'moeda'; break;
      case 'pedidos': $atual = resumoVendas($de, $ate)['pedidos']; break;
      case 'ticket_medio': $atual = resumoVendas($de, $ate)['ticket_medio']; $unidade = 'moeda'; break;
      case 'margem':
        $r = resultado($de, $ate);
        $atual = $r['margem_percentual'] === null ? 0 : round($r['margem_percentual'] * 10000) / 100;
        $unidade = 'percentual';
        break;
      case 'quantidade_produto':
        $atual = n(Db::valor("SELECT COALESCE(sum(ip.quantidade),0) FROM itens_pedido ip JOIN pedidos p ON p.id = ip.pedido_id
                               WHERE p.confeitaria_id = @cid AND p.status = 'entregue' AND ip.produto_id = :pr AND p.data BETWEEN :de AND :ate", $p + ['pr' => $m['produto_id']]));
        break;
      case 'clientes_novos':
        $atual = n(Db::valor("SELECT count(*) FROM (SELECT cliente_id, min(data) d FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND cliente_id IS NOT NULL GROUP BY cliente_id) x
                               WHERE d BETWEEN :de AND :ate", $p));
        break;
      case 'clientes_recorrentes':
        $atual = n(Db::valor(
          "SELECT count(*) FROM (SELECT cliente_id, sum(CASE WHEN data BETWEEN :de AND :ate THEN 1 ELSE 0 END) noper, min(data) prim
                                    FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND cliente_id IS NOT NULL GROUP BY cliente_id) x
            WHERE noper > 0 AND (noper >= 2 OR prim < :de2)", $p + ['de2' => $de]));
        break;
      case 'desperdicio':
        $reduzir = true; $unidade = 'moeda';
        $atual = m2(Db::valor("SELECT COALESCE(sum(-quantidade * COALESCE(custo_unitario,0)),0) FROM movimentacoes_estoque
                                WHERE confeitaria_id = @cid AND tipo IN ('perda','descarte') AND data BETWEEN :de AND :ate", $p));
        break;
      default: $atual = n($m['valor_manual']);
    }
    $alvo = n($m['valor_alvo']);
    $encerrada = $ate < $hoje;
    $naoIniciada = $de > $hoje;
    if ($reduzir) $status = $naoIniciada ? 'nao_iniciada' : ($encerrada ? ($atual <= $alvo ? 'alcancada' : 'nao_alcancada') : ($atual > $alvo ? 'nao_alcancada' : 'em_andamento'));
    else $status = ($atual >= $alvo && $alvo > 0) ? 'alcancada' : ($naoIniciada ? 'nao_iniciada' : ($encerrada ? 'nao_alcancada' : 'em_andamento'));
    $progresso = $reduzir ? ($alvo > 0 ? max(0, 1 - max(0, $atual - $alvo) / $alvo) : ($atual == 0 ? 1 : 0)) : ($alvo > 0 ? min(1, $atual / $alvo) : 0);
    $total = diasEntre($de, $ate) + 1;
    $decorridos = min($total, max(0, diasEntre($de, $hoje) + 1));
    $out[] = array_merge($m, [
      'valor_alvo' => $alvo, 'valor_manual' => $m['valor_manual'] === null ? null : n($m['valor_manual']), 'atual' => $atual, 'progresso' => $progresso,
      'status' => $status, 'reduzir' => $reduzir, 'unidade' => $unidade, 'tempo_decorrido' => $total > 0 ? $decorridos / $total : 1,
    ]);
  }
  return $out;
}

// ===================================================================== RELATÓRIOS (semanal / mensal)
function gerarDadosRelatorio(string $tipo, string $de, string $ate): array {
  $dias = diasEntre($de, $ate) + 1;
  $antDe = $tipo === 'mensal' ? inicioMes(addDias($de, -1)) : addDias($de, -$dias);
  $antAte = $tipo === 'mensal' ? fimMes(addDias($de, -1)) : addDias($de, -1);
  $p = ['de' => $de, 'ate' => $ate];
  $c = configConfeitaria();
  $vendas = resumoVendas($de, $ate);
  $vendasAnt = resumoVendas($antDe, $antAte);
  $res = resultado($de, $ate);
  $resAnt = resultado($antDe, $antAte);
  $fluxo = fluxoCaixa($de, $ate);
  $ranking = rankingProdutos($de, $ate);
  $comp = fn(float $a, float $b) => ['atual' => $a, 'anterior' => $b] + variacao($a, $b);

  // B. Desempenho das vendas
  $porCanal = array_map(fn($r) => ['canal' => $r['canal'], 'pedidos' => (int)$r['pedidos'], 'faturamento' => m2($r['faturamento'])], Db::todos(
    'SELECT canal, count(pedido_id) pedidos, sum(liquido) faturamento FROM ' . VR . ' v WHERE data BETWEEN :de AND :ate GROUP BY canal ORDER BY faturamento DESC', $p));
  $porDia = serieVendas($de, $ate, 'day');
  $horarios = array_map(fn($h) => ['hora' => (int)$h['hora'], 'pedidos' => (int)$h['pedidos']], Db::todos(
    "SELECT HOUR(horario) hora, count(*) pedidos FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND horario IS NOT NULL AND data BETWEEN :de AND :ate
      GROUP BY HOUR(horario) ORDER BY pedidos DESC, hora", $p));
  $totalComHorario = array_sum(array_column($horarios, 'pedidos'));

  // D. Produtos
  $margens = margensProdutos();
  $comVenda = array_values(array_filter($ranking, fn($r) => $r['produto_id'] !== null));
  $ordenar = function (array $l, callable $cmp) { usort($l, $cmp); return $l; };
  $maiorFat = $comVenda[0] ?? null;
  $maiorQtd = $ordenar($comVenda, fn($a, $b) => $b['quantidade'] <=> $a['quantidade'])[0] ?? null;
  $maiorMargem = $ordenar(array_values(array_filter($comVenda, fn($r) => $r['margem_percentual'] !== null)), fn($a, $b) => $b['margem_percentual'] <=> $a['margem_percentual'])[0] ?? null;
  $idsVendidos = array_column($comVenda, 'produto_id');
  $semVenda = array_values(array_map(fn($m) => $m['nome'], array_filter($margens, fn($m) => $m['status'] === 'ativo' && !in_array($m['id'], $idsVendidos, true))));
  $menor = count($comVenda) > 1 ? $ordenar($comVenda, fn($a, $b) => $a['faturamento'] <=> $b['faturamento'])[0] : null;
  $revisarPreco = array_values(array_map(fn($m) => ['nome' => $m['nome'], 'margem_percentual' => $m['margem_percentual'], 'sem_preco' => $m['sem_preco']],
    array_filter($margens, fn($m) => $m['status'] === 'ativo' && ($m['abaixo_meta'] || $m['sem_preco']))));

  // E. Estoque
  $usados = array_map(fn($r) => ['nome' => $r['nome'], 'unidade' => $r['unidade'], 'quantidade' => n($r['quantidade']), 'valor' => m2($r['valor'])], Db::todos(
    "SELECT i.nome, i.unidade, sum(-m.quantidade) quantidade, sum(-m.quantidade * COALESCE(m.custo_unitario,0)) valor FROM movimentacoes_estoque m JOIN ingredientes i ON i.id = m.ingrediente_id
      WHERE m.confeitaria_id = @cid AND m.tipo = 'saida_producao' AND m.data BETWEEN :de AND :ate GROUP BY i.nome, i.unidade ORDER BY valor DESC", $p));
  $compras = Db::um("SELECT count(*) qtd, COALESCE(sum(valor_total),0) valor FROM compras WHERE confeitaria_id = @cid AND status = 'realizada' AND data BETWEEN :de AND :ate", $p);
  $abaixoMin = array_map(fn($r) => ['nome' => $r['nome'], 'unidade' => $r['unidade'], 'atual' => n($r['quantidade_atual']), 'minimo' => n($r['quantidade_minima'])], Db::todos(
    'SELECT nome, unidade, quantidade_atual, quantidade_minima FROM ingredientes WHERE confeitaria_id = @cid AND ativo = 1 AND quantidade_minima > 0 AND quantidade_atual <= quantidade_minima ORDER BY nome'));
  $vencendo = array_map(fn($r) => ['nome' => $r['nome'], 'lote' => $r['lote'], 'validade' => $r['data_validade'], 'quantidade' => n($r['quantidade_atual']), 'unidade' => $r['unidade']], Db::todos(
    'SELECT i.nome, l.lote, l.data_validade, l.quantidade_atual, i.unidade FROM lotes_estoque l JOIN ingredientes i ON i.id = l.ingrediente_id
      WHERE l.confeitaria_id = @cid AND l.quantidade_atual > 0 AND l.data_validade IS NOT NULL AND l.data_validade <= :l ORDER BY l.data_validade', ['l' => addDias($ate, (int)$c['dias_alerta_validade'])]));
  $perdas = array_map(fn($r) => ['nome' => $r['nome'], 'unidade' => $r['unidade'], 'tipo' => $r['tipo'], 'quantidade' => n($r['quantidade']), 'valor' => m2($r['valor'])], Db::todos(
    "SELECT i.nome, i.unidade, m.tipo, sum(-m.quantidade) quantidade, sum(-m.quantidade * COALESCE(m.custo_unitario,0)) valor FROM movimentacoes_estoque m JOIN ingredientes i ON i.id = m.ingrediente_id
      WHERE m.confeitaria_id = @cid AND m.tipo IN ('perda','descarte') AND m.data BETWEEN :de AND :ate GROUP BY i.nome, i.unidade, m.tipo ORDER BY valor DESC", $p));
  $totalPerdas = array_sum(array_column($perdas, 'valor'));

  // F. Produção
  $dc = 'COALESCE(' . dataLocal('conclusao_em') . ', data_planejada)';
  $prod = Db::um(
    "SELECT count(*) lotes, COALESCE(sum(quantidade_planejada),0) planejado, COALESCE(sum(quantidade_real),0) produzido, COALESCE(sum(perdas),0) perdas, COALESCE(sum(custo_real),0) custo
       FROM producoes WHERE confeitaria_id = @cid AND status = 'concluida' AND $dc BETWEEN :de AND :ate", $p);
  $dcp = 'COALESCE(' . dataLocal('p.conclusao_em') . ', p.data_planejada)';
  $prodDet = array_map(fn($r) => ['nome' => $r['nome'], 'planejado' => n($r['planejado']), 'real' => n($r['produzido']), 'perdas' => n($r['perdas']),
    'rendimento' => n($r['planejado']) > 0 ? n($r['produzido']) / n($r['planejado']) : null], Db::todos(
    "SELECT r.nome, sum(p.quantidade_planejada) planejado, sum(p.quantidade_real) produzido, sum(p.perdas) perdas FROM producoes p JOIN receitas r ON r.id = p.receita_id
      WHERE p.confeitaria_id = @cid AND p.status = 'concluida' AND $dcp BETWEEN :de AND :ate GROUP BY r.nome ORDER BY r.nome", $p));
  $vendidoQtd = array_sum(array_column($ranking, 'quantidade'));

  // G. Marketing
  $pubs = array_map(fn($r) => ['formato' => $r['formato'], 'qtd' => (int)$r['qtd']], Db::todos(
    "SELECT formato, count(*) qtd FROM publicacoes WHERE confeitaria_id = @cid AND status = 'publicado' AND data BETWEEN :de AND :ate GROUP BY formato ORDER BY qtd DESC", $p));
  $camps = array_map(fn($r) => ['nome' => $r['nome'], 'tipo' => $r['tipo'], 'desconto_percentual' => n($r['desconto_percentual']), 'investimento' => m2($r['investimento']),
    'pedidos' => (int)$r['pedidos'], 'faturamento' => m2($r['faturamento']), 'margem' => m2($r['margem']), 'resultado' => m2(d_sub($r['margem'], $r['investimento']))], Db::todos(
    "SELECT c.nome, c.tipo, c.desconto_percentual, c.investimento,
            (SELECT count(*) FROM pedidos p WHERE p.campanha_id = c.id AND p.status = 'entregue' AND p.data BETWEEN :de1 AND :ate1) pedidos,
            (SELECT COALESCE(sum(total),0) FROM pedidos p WHERE p.campanha_id = c.id AND p.status = 'entregue' AND p.data BETWEEN :de2 AND :ate2) faturamento,
            (SELECT COALESCE(sum(total - custo_produtos - valor_taxas),0) FROM pedidos p WHERE p.campanha_id = c.id AND p.status = 'entregue' AND p.data BETWEEN :de3 AND :ate3) margem
       FROM campanhas c WHERE c.confeitaria_id = @cid AND c.status <> 'cancelada' AND COALESCE(c.data_inicio, '1900-01-01') <= :ate AND COALESCE(c.data_fim, '2999-12-31') >= :de",
    $p + ['de1' => $de, 'ate1' => $ate, 'de2' => $de, 'ate2' => $ate, 'de3' => $de, 'ate3' => $ate]));

  // Custos de ingredientes que mudaram no período (fatos registrados, sem inferir causa)
  $hist = fn(string $cond) => "SELECT ingrediente_id, pu FROM (SELECT ingrediente_id, preco/quantidade pu,
       ROW_NUMBER() OVER (PARTITION BY ingrediente_id ORDER BY data DESC, created_at DESC) rn FROM historico_precos WHERE confeitaria_id = @cid AND $cond) h WHERE rn = 1";
  $precos = array_map(fn($r) => ['nome' => $r['nome'], 'unidade' => $r['unidade'], 'anterior' => n($r['anterior']), 'atual' => n($r['atual']),
    'variacao' => n($r['anterior']) > 0 ? (n($r['atual']) - n($r['anterior'])) / n($r['anterior']) : null], Db::todos(
    'SELECT i.nome, i.unidade, antes.pu anterior, atual.pu atual FROM (' . $hist('data <= :ate') . ') atual
       JOIN (' . $hist('data < :de') . ') antes ON antes.ingrediente_id = atual.ingrediente_id
       JOIN ingredientes i ON i.id = atual.ingrediente_id WHERE atual.pu <> antes.pu', $p));

  // H. Diagnóstico — apenas fatos observados nos dados
  $diag = [];
  $vf = variacao($vendas['faturamento'], $vendasAnt['faturamento']);
  if ($vendas['faturamento'] == 0 && $vendas['pedidos'] === 0) $diag[] = ['tipo' => 'info', 'texto' => 'Nenhuma venda registrada no período. Registre os pedidos entregues para acompanhar o desempenho.'];
  elseif ($vf['semBase']) $diag[] = ['tipo' => 'info', 'texto' => 'Não há vendas no período anterior para comparação percentual.'];
  elseif ($vf['absoluta'] > 0) $diag[] = ['tipo' => 'positivo', 'texto' => 'O faturamento aumentou ' . pct1($vf['percentual']) . '% em relação ao período anterior.'];
  elseif ($vf['absoluta'] < 0) $diag[] = ['tipo' => 'atencao', 'texto' => 'O faturamento diminuiu ' . pct1(abs($vf['percentual'])) . '% em relação ao período anterior.'];
  else $diag[] = ['tipo' => 'info', 'texto' => 'O faturamento ficou igual ao do período anterior.'];
  if ($maiorQtd) $diag[] = ['tipo' => 'info', 'texto' => "O produto mais vendido foi {$maiorQtd['nome']} (" . qtd($maiorQtd['quantidade']) . ' unidades).'];
  foreach ($precos as $pr) {
    if ($pr['variacao'] === null || abs($pr['variacao']) < 0.01) continue;
    $diag[] = ['tipo' => $pr['variacao'] > 0 ? 'atencao' : 'positivo', 'texto' => "O custo de {$pr['nome']} " . ($pr['variacao'] > 0 ? 'aumentou' : 'diminuiu') . ' ' . pct1(abs($pr['variacao'])) . "% (preço por {$pr['unidade']})."];
  }
  foreach (array_slice($abaixoMin, 0, 5) as $a) $diag[] = ['tipo' => 'atencao', 'texto' => "O estoque de {$a['nome']} está abaixo do mínimo (" . qtd($a['atual']) . ' de ' . qtd($a['minimo']) . " {$a['unidade']})."];
  foreach (array_slice($revisarPreco, 0, 5) as $r) {
    $diag[] = ['tipo' => 'atencao', 'texto' => $r['sem_preco'] ? "{$r['nome']} está ativo sem preço de venda definido."
      : "A margem de contribuição de {$r['nome']} (" . pct1($r['margem_percentual'] ?? 0) . '%) está abaixo da meta de ' . pct0(n($c['meta_margem_contribuicao'])) . '%.'];
  }
  if ($fluxo['contas_pagar']) $diag[] = ['tipo' => 'atencao', 'texto' => 'Existem ' . count($fluxo['contas_pagar']) . ' despesa(s) pendente(s), somando R$ ' . brl($fluxo['total_pagar']) . '.'];
  if ($fluxo['contas_receber']) $diag[] = ['tipo' => 'info', 'texto' => 'Há R$ ' . brl($fluxo['total_receber']) . ' a receber de clientes.'];
  if ($perdas) $diag[] = ['tipo' => 'atencao', 'texto' => 'Foram registradas perdas/descartes de insumos no valor de R$ ' . brl($totalPerdas) . '.'];
  if ($vendasAnt['ticket_medio'] > 0 && $vendas['ticket_medio'] > 0) {
    $vt = variacao($vendas['ticket_medio'], $vendasAnt['ticket_medio']);
    if (abs($vt['percentual']) >= 0.05) $diag[] = ['tipo' => $vt['absoluta'] > 0 ? 'positivo' : 'atencao', 'texto' => 'O ticket médio ' . ($vt['absoluta'] > 0 ? 'subiu' : 'caiu') . ' ' . pct1(abs($vt['percentual'])) . '%.'];
  }
  if ($res['estimado']) $diag[] = ['tipo' => 'info', 'texto' => 'O resultado é estimado: ' . implode(' ', $res['avisos'])];

  $despesasTot = fn(array $r) => $r['custos_fixos'] + $r['impostos'] + $r['compras_estoque'] + $r['investimentos'];
  $porQtd = $ordenar($ranking, fn($a, $b) => $b['quantidade'] <=> $a['quantidade']);
  $dados = [
    'tipo' => $tipo, 'periodo' => ['de' => $de, 'ate' => $ate], 'periodo_anterior' => ['de' => $antDe, 'ate' => $antAte],
    'confeitaria' => $c['nome'], 'gerado_em' => gmdate('Y-m-d\TH:i:s.v\Z'),
    'resumo' => [
      'faturamento' => $comp($vendas['faturamento'], $vendasAnt['faturamento']),
      'pedidos' => $comp($vendas['pedidos'], $vendasAnt['pedidos']),
      'ticket_medio' => $comp($vendas['ticket_medio'], $vendasAnt['ticket_medio']),
      'custos_variaveis' => $comp($vendas['custos_variaveis'], $vendasAnt['custos_variaveis']),
      'margem_contribuicao' => $comp($res['margem_contribuicao'], $resAnt['margem_contribuicao']),
      'despesas' => $comp(round($despesasTot($res), 2), round($despesasTot($resAnt), 2)),
      'resultado_operacional' => $comp($res['resultado_operacional'], $resAnt['resultado_operacional']),
    ],
    'vendas' => [
      'mais_vendidos' => array_slice($porQtd, 0, 5),
      'menos_vendidos' => $comVenda ? array_slice($ordenar($comVenda, fn($a, $b) => $a['quantidade'] <=> $b['quantidade']), 0, 3) : [],
      'sem_venda' => $semVenda,
      'por_produto' => $ranking, 'por_canal' => $porCanal,
      'por_dia' => array_map(fn($d) => ['data' => $d['inicio'], 'faturamento' => $d['faturamento'], 'pedidos' => $d['pedidos']], $porDia),
      'horarios' => $totalComHorario >= 5 ? $horarios : [],
      'horarios_insuficiente' => $totalComHorario < 5,
    ],
    'financeiro' => [
      'entradas' => $fluxo['entradas'], 'saidas' => $fluxo['saidas'], 'saldo_inicial' => $fluxo['saldo_inicial'], 'saldo_final' => $fluxo['saldo_final'],
      'despesas_pagas' => $fluxo['saidas'], 'despesas_pendentes' => $fluxo['total_pagar'], 'contas_pendentes' => array_slice($fluxo['contas_pagar'], 0, 20),
      'custo_produtos' => $res['custo_produtos'], 'taxas_plataformas' => $res['taxas'], 'resultado' => $res,
    ],
    'produtos' => [
      'maior_faturamento' => $maiorFat, 'maior_margem' => $maiorMargem, 'maior_quantidade' => $maiorQtd, 'menor_desempenho' => $menor,
      'sem_venda' => $semVenda, 'revisar_preco' => $revisarPreco,
    ],
    'estoque' => ['utilizados' => $usados, 'compras' => ['quantidade' => (int)$compras['qtd'], 'valor' => m2($compras['valor'])], 'abaixo_minimo' => $abaixoMin,
      'vencendo' => $vencendo, 'perdas' => $perdas, 'variacao_precos' => $precos],
    'producao' => [
      'lotes' => (int)$prod['lotes'], 'planejado' => n($prod['planejado']), 'produzido' => n($prod['produzido']), 'perdas' => n($prod['perdas']), 'custo' => m2($prod['custo']),
      'vendido' => $vendidoQtd, 'rendimento_medio' => n($prod['planejado']) > 0 ? n($prod['produzido']) / n($prod['planejado']) : null, 'detalhes' => $prodDet,
    ],
    'marketing' => ['publicacoes' => $pubs, 'total_publicacoes' => array_sum(array_column($pubs, 'qtd')), 'campanhas' => $camps, 'pedidos_por_canal' => $porCanal],
    'diagnostico' => $diag,
  ];

  if ($tipo === 'mensal') {
    $evol = serieVendas(inicioMes(addDias($de, -150)), $ate, 'month');
    $dh = dataLocal('h.data');
    $custos = array_map(fn($x) => ['nome' => $x['nome'], 'data' => $x['data'], 'anterior' => n($x['anterior']), 'novo' => n($x['novo'])], Db::todos(
      "SELECT r.nome, $dh data, h.custo_unitario_anterior anterior, h.custo_unitario_novo novo FROM historico_receitas h JOIN receitas r ON r.id = h.receita_id
        WHERE h.confeitaria_id = @cid AND $dh BETWEEN :de AND :ate AND h.custo_unitario_anterior IS NOT NULL ORDER BY h.data", $p));
    $cli = Db::um(
      'SELECT (SELECT count(*) FROM clientes WHERE confeitaria_id = @cid AND ' . dataLocal('created_at') . " BETWEEN :de1 AND :ate1) cadastrados,
              (SELECT count(*) FROM (SELECT cliente_id, min(data) d FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND cliente_id IS NOT NULL GROUP BY cliente_id) x
                WHERE d BETWEEN :de2 AND :ate2) novos_compradores,
              (SELECT count(DISTINCT cliente_id) FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND data BETWEEN :de3 AND :ate3) compradores",
      ['de1' => $de, 'ate1' => $ate, 'de2' => $de, 'ate2' => $ate, 'de3' => $de, 'ate3' => $ate]);
    $metas = [];
    foreach (progressoMetas() as $m) {
      if ($m['data_inicio'] <= $ate && $m['data_fim'] >= $de) $metas[] = ['titulo' => $m['titulo'], 'alvo' => $m['valor_alvo'], 'atual' => $m['atual'], 'status' => $m['status'], 'unidade' => $m['unidade']];
    }
    $dados['mensal'] = [
      'evolucao' => $evol, 'evolucao_custos' => $custos,
      'clientes' => ['cadastrados' => (int)$cli['cadastrados'], 'novos_compradores' => (int)$cli['novos_compradores'], 'compradores' => (int)$cli['compradores']],
      'metas' => $metas,
      'mais_rentaveis' => array_slice($ordenar($ranking, fn($a, $b) => $b['margem_contribuicao'] <=> $a['margem_contribuicao']), 0, 5),
      'desperdicios' => ['valor' => m2($totalPerdas), 'perdas_producao' => n($prod['perdas'])],
    ];
  }
  return $dados;
}
