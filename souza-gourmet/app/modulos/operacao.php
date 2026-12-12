<?php
/** Fichas técnicas, estoque, compras e produção. */
declare(strict_types=1);

// ===================================================================== FICHAS TÉCNICAS
const ESQ_RECEITA = [
  'nome' => ['texto', 'max' => 160, 'msg' => null],
  'produto_id' => UUIDO,
  'categoria' => ['textoOpc'],
  'rendimento' => ['numero', 'positivo' => true, 'msg' => 'o rendimento deve ser maior que zero'],
  'peso_porcao' => ['textoOpc'],
  'tempo_preparo_min' => ['inteiroOpc', 'min' => 0],
  'perda_percentual' => ['numero', 'min' => 0, 'max' => 0.95, 'msgMax' => 'perda deve ser menor que 95%', 'padrao' => 0],
  'instrucoes' => ['textoOpc'],
  'observacoes' => ['textoOpc'],
  'itens' => ['lista', 'padrao' => [], 'item' => [
    'ingrediente_id' => ['uuid', 'msg' => 'selecione o ingrediente'],
    'quantidade' => ['numero', 'positivo' => true, 'msg' => 'quantidade deve ser maior que zero'],
    'por_unidade' => ['bool', 'padrao' => false],
  ]],
  'custos' => ['lista', 'padrao' => [], 'item' => [
    'descricao' => ['texto'],
    'valor' => DIN,
    'por_unidade' => ['bool', 'padrao' => false],
  ]],
];

Rotas::get('/receitas', fn() => Db::todos(
  'SELECT r.*, p.nome AS produto_nome, p.preco_venda AS produto_preco, p.quantidade_embalagem,
          (SELECT count(*) FROM itens_receita i WHERE i.receita_id = r.id) AS qtd_itens
     FROM receitas r LEFT JOIN produtos p ON p.id = r.produto_id WHERE r.confeitaria_id = @cid ORDER BY r.nome'));

Rotas::get('/receitas/{id}', function ($p) {
  $c = calcularReceita($p['id']);
  $r = $c['receita'];
  $prod = $r['produto_id'] ? Db::um('SELECT id, nome, preco_venda, quantidade_embalagem FROM produtos WHERE id = :id AND confeitaria_id = @cid', ['id' => $r['produto_id']]) : null;
  return $r + [
    'itens' => $c['itens'], 'custos' => $c['custos'],
    'calculo' => [
      'custo_ingredientes' => (float)$c['custo_ingredientes'], 'custo_embalagens' => (float)$c['custo_embalagens'], 'custo_outros' => (float)$c['custo_outros'],
      'custo_mao_obra' => (float)$c['custo_mao_obra'], 'custo_hora_mao_obra' => $c['custo_hora_mao_obra'],
      'custo_total' => (float)$c['custo_total'], 'rendimento' => n($r['rendimento']), 'rendimento_efetivo' => (float)$c['rendimento_efetivo'],
      'custo_unitario' => (float)$c['custo_unitario'], 'custo_ingredientes_unitario' => (float)$c['custo_ingredientes_unitario'],
    ],
    'produto' => $prod,
  ];
});

Rotas::get('/receitas/{id}/historico', fn($p) => Db::todos(
  'SELECT h.*, u.nome AS usuario_nome FROM historico_receitas h LEFT JOIN usuarios u ON u.id = h.usuario_id
    WHERE h.receita_id = :r AND h.confeitaria_id = @cid ORDER BY h.data DESC', ['r' => $p['id']]));

function gravarItensReceita(string $receitaId, array $d): void {
  Db::exec('DELETE FROM itens_receita WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $receitaId]);
  Db::exec('DELETE FROM custos_receita WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $receitaId]);
  foreach ($d['itens'] as $ordem => $it) {
    checarReferencias(['ingrediente_id' => $it['ingrediente_id']]);
    Db::inserir('itens_receita', ['receita_id' => $receitaId, 'ingrediente_id' => $it['ingrediente_id'], 'quantidade' => $it['quantidade'], 'por_unidade' => $it['por_unidade'], 'ordem' => $ordem]);
  }
  foreach ($d['custos'] as $c) {
    Db::inserir('custos_receita', ['receita_id' => $receitaId, 'descricao' => $c['descricao'], 'valor' => $c['valor'], 'por_unidade' => $c['por_unidade']]);
  }
}
function vincularProduto(string $receitaId, ?string $produtoId): void {
  if ($produtoId) Db::exec('UPDATE produtos SET receita_id = :r WHERE id = :p AND confeitaria_id = @cid', ['r' => $receitaId, 'p' => $produtoId]);
}
function camposReceita(array $d): array {
  return array_intersect_key($d, array_flip(['nome', 'produto_id', 'categoria', 'rendimento', 'peso_porcao', 'tempo_preparo_min', 'perda_percentual', 'instrucoes', 'observacoes']));
}

Rotas::post('/receitas', function () {
  exigirPapel(...EQUIPE);
  $d = validar(ESQ_RECEITA, Req::$corpo);
  checarReferencias(['produto_id' => $d['produto_id']]);
  $id = Db::inserir('receitas', camposReceita($d));
  gravarItensReceita($id, $d);
  vincularProduto($id, $d['produto_id']);
  recalcularReceita($id, 'Criação da ficha técnica', null);
  criado();
  return ['id' => $id];
});

Rotas::put('/receitas/{id}', function ($p) {
  exigirPapel(...EQUIPE);
  $d = validar(ESQ_RECEITA, Req::$corpo);
  $id = $p['id'];
  checarReferencias(['produto_id' => $d['produto_id']]);
  $antes = snapshotItens($id); // 404 se não existir
  $antProd = Db::valor('SELECT produto_id FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]);
  Db::atualizar('receitas', $id, camposReceita($d) + ['exemplo' => 0]);
  gravarItensReceita($id, $d);
  if ($antProd && $antProd !== $d['produto_id']) {
    Db::exec('UPDATE produtos SET receita_id = NULL WHERE id = :p AND receita_id = :r AND confeitaria_id = @cid', ['p' => $antProd, 'r' => $id]);
  }
  vincularProduto($id, $d['produto_id']);
  recalcularReceita($id, 'Edição da ficha técnica', $antes);
  return ['id' => $id];
});

Rotas::post('/receitas/{id}/duplicar', function ($p) {
  exigirPapel(...EQUIPE);
  $r = Db::um('SELECT * FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']]);
  if (!$r) erro(404, 'Ficha técnica não encontrada.');
  $novo = Db::inserir('receitas', [
    'nome' => mb_substr($r['nome'] . ' (cópia)', 0, 160), 'categoria' => $r['categoria'], 'rendimento' => $r['rendimento'], 'peso_porcao' => $r['peso_porcao'],
    'tempo_preparo_min' => $r['tempo_preparo_min'], 'perda_percentual' => $r['perda_percentual'], 'instrucoes' => $r['instrucoes'], 'observacoes' => $r['observacoes'],
  ]);
  foreach (Db::todos('SELECT * FROM itens_receita WHERE receita_id = :r AND confeitaria_id = @cid ORDER BY ordem', ['r' => $p['id']]) as $it) {
    Db::inserir('itens_receita', ['receita_id' => $novo, 'ingrediente_id' => $it['ingrediente_id'], 'quantidade' => $it['quantidade'], 'por_unidade' => $it['por_unidade'], 'ordem' => $it['ordem']]);
  }
  foreach (Db::todos('SELECT * FROM custos_receita WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $p['id']]) as $c) {
    Db::inserir('custos_receita', ['receita_id' => $novo, 'descricao' => $c['descricao'], 'valor' => $c['valor'], 'por_unidade' => $c['por_unidade']]);
  }
  recalcularReceita($novo, 'Duplicação', null);
  criado();
  return ['id' => $novo];
});

Rotas::del('/receitas/{id}', function ($p) {
  exigirPapel('admin');
  if (Db::valor('SELECT 1 FROM producoes WHERE receita_id = :r AND confeitaria_id = @cid LIMIT 1', ['r' => $p['id']])) {
    erro(409, 'Esta ficha já foi usada em produções e não pode ser excluída (histórico de rastreabilidade).');
  }
  Db::exec('UPDATE produtos SET receita_id = NULL WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $p['id']]);
  if (!Db::exec('DELETE FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']])) erro(404, 'Ficha técnica não encontrada.');
  return ['ok' => true];
});

// ===================================================================== ESTOQUE
Rotas::get('/estoque/movimentacoes', function () {
  exigirPapel(...EQUIPE);
  $w = ['m.confeitaria_id = @cid'];
  $p = [];
  foreach (['ingrediente_id' => 'm.ingrediente_id = :ing', 'tipo' => 'm.tipo = :tipo'] as $k => $cond) {
    if (Req::q($k) !== null) { $p[$k === 'ingrediente_id' ? 'ing' : 'tipo'] = Req::q($k); $w[] = $cond; }
  }
  if (dataValida(Req::q('de'))) { $p['de'] = Req::q('de'); $w[] = 'm.data >= :de'; }
  if (dataValida(Req::q('ate'))) { $p['ate'] = Req::q('ate'); $w[] = 'm.data <= :ate'; }
  return Db::todos(
    'SELECT m.*, i.nome AS ingrediente_nome, i.unidade, l.lote AS lote_codigo, u.nome AS usuario_nome,
            ROUND(ABS(m.quantidade) * COALESCE(m.custo_unitario,0), 2) AS valor
       FROM movimentacoes_estoque m JOIN ingredientes i ON i.id = m.ingrediente_id
       LEFT JOIN lotes_estoque l ON l.id = m.lote_id LEFT JOIN usuarios u ON u.id = m.usuario_id
      WHERE ' . implode(' AND ', $w) . ' ORDER BY m.created_at DESC LIMIT 500', $p);
});

Rotas::post('/estoque/movimentacoes', function () {
  exigirPapel(...EQUIPE);
  $d = validar([
    'ingrediente_id' => ['uuid', 'msg' => 'selecione o item'],
    'tipo' => ['enum', 'valores' => ['entrada', 'perda', 'descarte', 'ajuste']],
    'quantidade' => ['numero', 'positivo' => true, 'msg' => 'informe uma quantidade maior que zero'],
    'sentido' => ['enum', 'valores' => ['entrada', 'saida'], 'opcional' => true],
    'data' => ['data', 'opcional' => true],
    'lote' => ['textoOpc'], 'data_validade' => DATAO, 'lote_id' => UUIDO, 'observacoes' => ['textoOpc'],
    'confirmar_negativo' => ['bool', 'padrao' => false],
  ], Req::$corpo);
  checarReferencias(['ingrediente_id' => $d['ingrediente_id'], 'lote_id' => $d['lote_id']]);
  criado();
  if ($d['tipo'] === 'entrada') {
    return ['lote_id' => entradaComLote([
      'ingrediente_id' => $d['ingrediente_id'], 'quantidade' => $d['quantidade'], 'lote' => $d['lote'], 'data_validade' => $d['data_validade'],
      'data' => $d['data'] ?? null, 'observacoes' => $d['observacoes'],
    ])];
  }
  if ($d['tipo'] === 'ajuste' && ($d['sentido'] ?? null) === 'entrada') {
    return movimentar(['ingrediente_id' => $d['ingrediente_id'], 'tipo' => 'ajuste', 'quantidade' => $d['quantidade'], 'data' => $d['data'] ?? null,
      'observacoes' => $d['observacoes'] ?? 'Ajuste de inventário']);
  }
  return movimentar([
    'ingrediente_id' => $d['ingrediente_id'], 'tipo' => $d['tipo'], 'quantidade' => -$d['quantidade'], 'data' => $d['data'] ?? null,
    'lote_id' => $d['lote_id'], 'observacoes' => $d['observacoes'],
  ], $d['confirmar_negativo']);
});

/** Inventário: informa a contagem física e o sistema gera o ajuste da diferença. */
Rotas::post('/estoque/inventario', function () {
  exigirPapel(...EQUIPE);
  $d = validar(['contagens' => ['lista', 'min' => 1, 'item' => ['ingrediente_id' => ['uuid'], 'quantidade_contada' => ['numero', 'min' => 0]]]], Req::$corpo);
  $ajustes = 0;
  foreach ($d['contagens'] as $c) {
    $atual = Db::valor('SELECT quantidade_atual FROM ingredientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $c['ingrediente_id']]);
    if ($atual === null) continue;
    $dif = d_sub($c['quantidade_contada'], $atual);
    if (d_cmp($dif, 0) === 0) continue;
    movimentar(['ingrediente_id' => $c['ingrediente_id'], 'tipo' => 'ajuste', 'quantidade' => $dif, 'observacoes' => 'Ajuste de inventário (contagem física)'], true);
    $ajustes++;
  }
  return ['ajustes' => $ajustes];
});

Rotas::get('/estoque/lotes', function () {
  exigirPapel(...EQUIPE);
  $p = [];
  $w = ['l.confeitaria_id = @cid'];
  if (Req::q('ingrediente_id') !== null) { $p['i'] = Req::q('ingrediente_id'); $w[] = 'l.ingrediente_id = :i'; }
  if (Req::q('todos') !== '1') $w[] = 'l.quantidade_atual > 0';
  return Db::todos(
    'SELECT l.*, i.nome AS ingrediente_nome, i.unidade, f.nome AS fornecedor_nome
       FROM lotes_estoque l JOIN ingredientes i ON i.id = l.ingrediente_id LEFT JOIN fornecedores f ON f.id = l.fornecedor_id
      WHERE ' . implode(' AND ', $w) . ' ORDER BY l.data_validade IS NULL, l.data_validade, l.created_at', $p);
});

// ===================================================================== COMPRAS
Rotas::get('/compras', function () {
  exigirPapel(...EQUIPE);
  $compras = Db::todos(
    'SELECT c.*, f.nome AS fornecedor_nome, d.status AS despesa_status
       FROM compras c LEFT JOIN fornecedores f ON f.id = c.fornecedor_id LEFT JOIN despesas d ON d.id = c.despesa_id
      WHERE c.confeitaria_id = @cid ORDER BY c.data DESC, c.created_at DESC LIMIT 500');
  $itens = [];
  foreach (Db::todos('SELECT ic.compra_id, i.nome, ic.quantidade, i.unidade, ic.valor_total FROM itens_compra ic JOIN ingredientes i ON i.id = ic.ingrediente_id
                       WHERE ic.confeitaria_id = @cid ORDER BY i.nome') as $it) {
    $cid = $it['compra_id']; unset($it['compra_id']);
    $itens[$cid][] = $it;
  }
  foreach ($compras as &$c) $c['itens'] = $itens[$c['id']] ?? null;
  return $compras;
});

Rotas::get('/compras/{id}', function ($p) {
  exigirPapel(...EQUIPE);
  $c = Db::um('SELECT * FROM compras WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']]);
  if (!$c) erro(404, 'Compra não encontrada.');
  $c['itens'] = Db::todos('SELECT ic.*, i.nome, i.unidade FROM itens_compra ic JOIN ingredientes i ON i.id = ic.ingrediente_id WHERE ic.compra_id = :c AND ic.confeitaria_id = @cid', ['c' => $c['id']]);
  return $c;
});

function efetivarCompra(string $compraId, array $opts): void {
  $c = Db::um('SELECT * FROM compras WHERE id = :id AND confeitaria_id = @cid', ['id' => $compraId]);
  $itens = Db::todos('SELECT ic.*, i.tipo, i.nome FROM itens_compra ic JOIN ingredientes i ON i.id = ic.ingrediente_id WHERE ic.compra_id = :c AND ic.confeitaria_id = @cid', ['c' => $compraId]);
  foreach ($itens as $it) {
    $snaps = snapshotsPorIngrediente($it['ingrediente_id']);
    entradaComLote([
      'ingrediente_id' => $it['ingrediente_id'], 'quantidade' => $it['quantidade'], 'custo_total' => $it['valor_total'], 'lote' => $it['lote'],
      'data_validade' => $it['data_validade'], 'data' => $c['data'], 'fornecedor_id' => $c['fornecedor_id'], 'compra_id' => $compraId, 'observacoes' => 'Entrada por compra',
    ]);
    // Histórico de preços e atualização do preço de referência (última compra)
    Db::inserir('historico_precos', ['ingrediente_id' => $it['ingrediente_id'], 'fornecedor_id' => $c['fornecedor_id'], 'preco' => $it['valor_total'],
      'quantidade' => $it['quantidade'], 'data' => $c['data'], 'origem' => 'compra']);
    $ant = Db::um('SELECT preco_compra, quantidade_compra FROM ingredientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $it['ingrediente_id']]);
    $mudou = d_cmp(d_div($ant['preco_compra'], $ant['quantidade_compra']), d_div($it['valor_total'], $it['quantidade'])) !== 0;
    if (d_cmp($it['valor_total'], 0) > 0) {
      Db::exec('UPDATE ingredientes SET preco_compra = :p, quantidade_compra = :q, fornecedor_id = COALESCE(:f, fornecedor_id) WHERE id = :id AND confeitaria_id = @cid',
        ['id' => $it['ingrediente_id'], 'p' => $it['valor_total'], 'q' => $it['quantidade'], 'f' => $c['fornecedor_id']]);
      if ($mudou) recalcularPorIngrediente($it['ingrediente_id'], $snaps);
    }
  }
  if ($opts['gerar_despesa'] && d_cmp($c['valor_total'], 0) > 0) {
    $pago = $opts['pago'] && Ctx::$papel === 'admin';
    $soEmbalagem = $itens && array_reduce($itens, fn($ok, $i) => $ok && in_array($i['tipo'], ['embalagem', 'etiqueta'], true), true);
    $forn = $c['fornecedor_id'] ? Db::valor('SELECT nome FROM fornecedores WHERE id = :id AND confeitaria_id = @cid', ['id' => $c['fornecedor_id']]) : null;
    $venc = $opts['data_vencimento'] ?? $c['data'];
    $nomes = implode(', ', array_slice(array_column($itens, 'nome'), 0, 3)) . (count($itens) > 3 ? '…' : '');
    $did = Db::inserir('despesas', [
      'descricao' => mb_substr('Compra ' . ($forn ? 'de ' . $forn : 'de insumos') . ' — ' . $nomes, 0, 200),
      'categoria' => $soEmbalagem ? 'Embalagens' : 'Ingredientes', 'valor' => $c['valor_total'], 'data_vencimento' => $venc,
      'data_pagamento' => $pago ? $c['data'] : null, 'status' => $pago ? 'pago' : ($venc < hojeSP() ? 'atrasado' : 'pendente'),
      'forma_pagamento' => $c['forma_pagamento'], 'fornecedor_id' => $c['fornecedor_id'], 'compra_id' => $compraId,
      'orcamento_item_id' => $opts['orcamento_item_id'] ?? null, 'observacoes' => 'Gerada automaticamente pela compra',
    ]);
    Db::exec('UPDATE compras SET despesa_id = :d, pago = :p WHERE id = :id AND confeitaria_id = @cid', ['id' => $compraId, 'd' => $did, 'p' => $pago]);
  }
}

Rotas::post('/compras', function () {
  exigirPapel(...EQUIPE);
  $d = validar([
    'fornecedor_id' => UUIDO, 'data' => DATA,
    'status' => ['enum', 'valores' => ['planejada', 'realizada'], 'padrao' => 'realizada'],
    'forma_pagamento' => ['textoOpc'], 'pago' => ['bool', 'padrao' => false], 'gerar_despesa' => ['bool', 'padrao' => true],
    'data_vencimento' => DATAO, 'orcamento_item_id' => UUIDO, 'observacoes' => ['textoOpc'],
    'itens' => ['lista', 'min' => 1, 'msgMin' => 'adicione ao menos um item', 'item' => [
      'ingrediente_id' => ['uuid', 'msg' => 'selecione o item'],
      'quantidade' => ['numero', 'positivo' => true, 'msg' => 'quantidade deve ser maior que zero'],
      'valor_total' => DIN, 'lote' => ['textoOpc'], 'data_validade' => DATAO,
    ]],
  ], Req::$corpo);
  checarReferencias(['fornecedor_id' => $d['fornecedor_id'], 'orcamento_item_id' => $d['orcamento_item_id']]);
  $total = '0';
  foreach ($d['itens'] as $it) { checarReferencias(['ingrediente_id' => $it['ingrediente_id']]); $total = d_add($total, $it['valor_total']); }
  $id = Db::inserir('compras', [
    'fornecedor_id' => $d['fornecedor_id'], 'data' => $d['data'], 'status' => $d['status'], 'valor_total' => d_round($total, 2),
    'forma_pagamento' => $d['forma_pagamento'], 'orcamento_item_id' => $d['orcamento_item_id'], 'observacoes' => $d['observacoes'],
  ]);
  foreach ($d['itens'] as $it) {
    Db::inserir('itens_compra', ['compra_id' => $id, 'ingrediente_id' => $it['ingrediente_id'], 'quantidade' => $it['quantidade'],
      'valor_total' => $it['valor_total'], 'lote' => $it['lote'], 'data_validade' => $it['data_validade']]);
  }
  if ($d['status'] === 'realizada') efetivarCompra($id, $d);
  criado();
  return ['id' => $id];
});

Rotas::post('/compras/{id}/realizar', function ($p) {
  exigirPapel(...EQUIPE);
  $d = validar(['pago' => ['bool', 'padrao' => false], 'gerar_despesa' => ['bool', 'padrao' => true], 'data_vencimento' => DATAO,
    'orcamento_item_id' => UUIDO, 'data' => ['data', 'opcional' => true]], Req::$corpo);
  checarReferencias(['orcamento_item_id' => $d['orcamento_item_id']]);
  $st = Db::valor('SELECT status FROM compras WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $p['id']]);
  if ($st === null) erro(404, 'Compra não encontrada.');
  if ($st !== 'planejada') erro(409, 'Apenas compras planejadas podem ser efetivadas.');
  Db::exec("UPDATE compras SET status = 'realizada', data = COALESCE(:d, data) WHERE id = :id AND confeitaria_id = @cid", ['id' => $p['id'], 'd' => $d['data'] ?? null]);
  efetivarCompra($p['id'], $d);
  return ['ok' => true];
});

Rotas::post('/compras/{id}/cancelar', function ($p) {
  exigirPapel('admin');
  $c = Db::um('SELECT * FROM compras WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $p['id']]);
  if (!$c) erro(404, 'Compra não encontrada.');
  if ($c['status'] === 'cancelada') erro(409, 'Compra já cancelada.');
  if ($c['status'] === 'realizada') {
    foreach (Db::todos('SELECT * FROM lotes_estoque WHERE compra_id = :c AND confeitaria_id = @cid', ['c' => $c['id']]) as $l) {
      if (d_cmp($l['quantidade_atual'], 0) > 0) {
        movimentar(['ingrediente_id' => $l['ingrediente_id'], 'tipo' => 'ajuste', 'quantidade' => d_sub(0, $l['quantidade_atual']), 'lote_id' => $l['id'],
          'observacoes' => 'Estorno por cancelamento de compra'], true);
      }
    }
    if ($c['despesa_id']) Db::exec("UPDATE despesas SET status = 'cancelado', data_pagamento = NULL WHERE id = :id AND confeitaria_id = @cid", ['id' => $c['despesa_id']]);
  }
  Db::exec("UPDATE compras SET status = 'cancelada' WHERE id = :id AND confeitaria_id = @cid", ['id' => $c['id']]);
  return ['ok' => true];
});

Rotas::del('/compras/{id}', function ($p) {
  exigirPapel('admin');
  $st = Db::valor('SELECT status FROM compras WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']]);
  if ($st === null) erro(404, 'Compra não encontrada.');
  if ($st === 'realizada') erro(409, 'Compras realizadas não podem ser excluídas — cancele para estornar o estoque e a despesa.');
  Db::exec('DELETE FROM compras WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id']]);
  return ['ok' => true];
});

/** Necessidade de ingredientes por produção planejada e pedidos confirmados sem estoque pronto. */
function necessidades(): array {
  $nec = [];
  $add = function (string $id, string $q) use (&$nec) { $nec[$id] = d_add($nec[$id] ?? '0', $q); };
  $prods = Db::todos(
    "SELECT p.lotes, ir.ingrediente_id, ir.quantidade, ir.por_unidade, r.rendimento
       FROM producoes p JOIN receitas r ON r.id = p.receita_id JOIN itens_receita ir ON ir.receita_id = r.id
      WHERE p.confeitaria_id = @cid AND p.status IN ('planejada','em_andamento')");
  foreach ($prods as $p) $add($p['ingrediente_id'], d_mul($p['por_unidade'] ? d_mul($p['quantidade'], $p['rendimento']) : num_str($p['quantidade']), $p['lotes']));
  // Pedidos confirmados: unidades que faltam além do estoque pronto e da produção já planejada
  $falta = Db::todos(
    "SELECT pr.id, pr.receita_id, pr.quantidade_embalagem, r.rendimento,
            GREATEST(0, dem.q * pr.quantidade_embalagem - pr.estoque_pronto - COALESCE(plan.q,0)) AS faltam_unidades
       FROM (SELECT ip.produto_id, sum(ip.quantidade) AS q FROM itens_pedido ip JOIN pedidos pe ON pe.id = ip.pedido_id
              WHERE pe.confeitaria_id = @cid AND pe.status IN ('recebido','confirmado','em_producao') AND ip.produto_id IS NOT NULL GROUP BY ip.produto_id) dem
       JOIN produtos pr ON pr.id = dem.produto_id JOIN receitas r ON r.id = pr.receita_id
       LEFT JOIN (SELECT produto_id, sum(quantidade_planejada) AS q FROM producoes
                   WHERE confeitaria_id = @cid AND status IN ('planejada','em_andamento') AND produto_id IS NOT NULL GROUP BY produto_id) plan
         ON plan.produto_id = pr.id
      WHERE pr.confeitaria_id = @cid");
  foreach ($falta as $f) {
    if (d_cmp($f['faltam_unidades'], 0) <= 0) continue;
    $lotes = d_div($f['faltam_unidades'], $f['rendimento']);
    foreach (Db::todos('SELECT ingrediente_id, quantidade, por_unidade FROM itens_receita WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $f['receita_id']]) as $it) {
      $add($it['ingrediente_id'], d_mul($it['por_unidade'] ? d_mul($it['quantidade'], $f['rendimento']) : num_str($it['quantidade']), $lotes));
    }
  }
  return $nec;
}

Rotas::get('/compras/sugestoes/lista', function () {
  exigirPapel(...EQUIPE);
  $nec = necessidades();
  $ings = Db::todos(
    'SELECT i.id, i.nome, i.tipo, i.unidade, i.quantidade_atual, i.quantidade_minima, i.preco_compra, i.quantidade_compra, f.nome AS fornecedor_nome, i.fornecedor_id
       FROM ingredientes i LEFT JOIN fornecedores f ON f.id = i.fornecedor_id WHERE i.confeitaria_id = @cid AND i.ativo = 1 ORDER BY i.tipo, i.nome');
  $lista = [];
  $total = 0.0;
  foreach ($ings as $i) {
    $necessario = $nec[$i['id']] ?? '0';
    $comprar = d_sub(d_add($necessario, $i['quantidade_minima']), $i['quantidade_atual']);
    if (d_cmp($comprar, 0) <= 0) continue;
    $pacotes = d_ceil(d_div($comprar, $i['quantidade_compra']));
    $custo = m2(d_mul($pacotes, $i['preco_compra']));
    $total += $custo;
    $lista[] = [
      'ingrediente_id' => $i['id'], 'nome' => $i['nome'], 'tipo' => $i['tipo'], 'unidade' => $i['unidade'], 'fornecedor_id' => $i['fornecedor_id'],
      'fornecedor_nome' => $i['fornecedor_nome'], 'quantidade_atual' => n($i['quantidade_atual']), 'quantidade_minima' => n($i['quantidade_minima']),
      'necessidade_producao' => (float)$necessario, 'quantidade_comprar' => f($comprar, 3), 'pacotes' => (int)$pacotes, 'tamanho_pacote' => n($i['quantidade_compra']),
      'custo_estimado' => $custo,
      'motivo' => d_cmp($necessario, 0) > 0 ? (d_cmp($i['quantidade_atual'], $necessario) < 0 ? 'Produção/pedidos' : 'Repor mínimo após produção') : 'Abaixo do mínimo',
    ];
  }
  return ['itens' => $lista, 'total_estimado' => round($total, 2)];
});

/** Comparador de preços por unidade de medida (por kg, litro ou unidade): último preço por ingrediente × fornecedor. */
Rotas::get('/compras/comparador/precos', function () {
  exigirPapel(...EQUIPE);
  $p = [];
  $filtro = '';
  if (Req::q('ingrediente_id') !== null) { $p['i'] = Req::q('ingrediente_id'); $filtro = ' AND h.ingrediente_id = :i'; }
  return Db::todos(
    "SELECT ingrediente_id, ingrediente_nome, unidade, fornecedor_id, fornecedor_nome, preco, quantidade, data, origem, preco_referencia FROM (
       SELECT h.ingrediente_id, i.nome AS ingrediente_nome, i.unidade, h.fornecedor_id, COALESCE(f.nome, 'Sem fornecedor') AS fornecedor_nome,
              h.preco, h.quantidade, h.data, h.origem,
              ROUND(h.preco / h.quantidade * CASE WHEN i.unidade IN ('g','ml') THEN 1000 ELSE 1 END, 4) AS preco_referencia,
              ROW_NUMBER() OVER (PARTITION BY h.ingrediente_id, COALESCE(h.fornecedor_id, 'sem') ORDER BY h.data DESC, h.created_at DESC) AS rn
         FROM historico_precos h JOIN ingredientes i ON i.id = h.ingrediente_id LEFT JOIN fornecedores f ON f.id = h.fornecedor_id
        WHERE h.confeitaria_id = @cid$filtro) x
      WHERE rn = 1 ORDER BY ingrediente_id, COALESCE(fornecedor_id, 'sem')", $p);
});

// ===================================================================== PRODUÇÃO
Rotas::get('/producoes', function () {
  $w = ['p.confeitaria_id = @cid'];
  $p = [];
  if (dataValida(Req::q('de'))) { $p['de'] = Req::q('de'); $w[] = 'p.data_planejada >= :de'; }
  if (dataValida(Req::q('ate'))) { $p['ate'] = Req::q('ate'); $w[] = 'p.data_planejada <= :ate'; }
  if (Req::q('status') !== null) { $p['st'] = Req::q('status'); $w[] = 'p.status = :st'; }
  return Db::todos(
    'SELECT p.*, r.nome AS receita_nome, r.rendimento, r.custo_total AS custo_lote_previsto, r.custo_unitario AS custo_unitario_previsto, pr.nome AS produto_nome
       FROM producoes p JOIN receitas r ON r.id = p.receita_id LEFT JOIN produtos pr ON pr.id = p.produto_id
      WHERE ' . implode(' AND ', $w) . ' ORDER BY p.data_planejada DESC, p.created_at DESC LIMIT 500', $p);
});

function consumoPrevisto(string $producaoId): array {
  $p = Db::um('SELECT p.*, r.rendimento FROM producoes p JOIN receitas r ON r.id = p.receita_id WHERE p.id = :id AND p.confeitaria_id = @cid', ['id' => $producaoId]);
  if (!$p) erro(404, 'Produção não encontrada.');
  $itens = Db::todos(
    'SELECT ir.ingrediente_id, i.nome, i.unidade, i.tipo, i.quantidade_atual, ir.quantidade, ir.por_unidade, i.preco_compra, i.quantidade_compra
       FROM itens_receita ir JOIN ingredientes i ON i.id = ir.ingrediente_id WHERE ir.receita_id = :r AND ir.confeitaria_id = @cid ORDER BY ir.ordem', ['r' => $p['receita_id']]);
  $consumo = [];
  foreach ($itens as $i) {
    $q = d_mul($i['por_unidade'] ? d_mul($i['quantidade'], $p['rendimento']) : num_str($i['quantidade']), $p['lotes']);
    $consumo[] = [
      'ingrediente_id' => $i['ingrediente_id'], 'nome' => $i['nome'], 'unidade' => $i['unidade'], 'tipo' => $i['tipo'],
      'quantidade' => f($q, 3), 'disponivel' => n($i['quantidade_atual']), 'suficiente' => d_cmp($i['quantidade_atual'], $q) >= 0,
      'custo' => f(d_div(d_mul($q, $i['preco_compra']), $i['quantidade_compra']), 4),
    ];
  }
  return ['producao' => $p, 'consumo' => $consumo];
}

Rotas::get('/producoes/{id}', function ($p) {
  $c = consumoPrevisto($p['id']);
  $r = Db::um('SELECT nome, instrucoes, rendimento, peso_porcao, tempo_preparo_min FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $c['producao']['receita_id']]);
  $movs = Db::todos('SELECT m.*, i.nome, i.unidade FROM movimentacoes_estoque m JOIN ingredientes i ON i.id = m.ingrediente_id
                      WHERE m.producao_id = :p AND m.confeitaria_id = @cid', ['p' => $p['id']]);
  return $c['producao'] + ['consumo_previsto' => $c['consumo'], 'receita' => $r, 'consumo_real' => $movs];
});

const ESQ_PRODUCAO = [
  'receita_id' => ['uuid', 'msg' => 'selecione a ficha técnica'],
  'data_planejada' => DATA,
  'lotes' => ['numero', 'positivo' => true, 'msg' => 'informe a quantidade de lotes (receitas)'],
  'responsavel' => ['textoOpc'], 'observacoes' => ['textoOpc'],
];

function dadosProducao(array $d): array {
  $r = Db::um('SELECT rendimento, produto_id FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $d['receita_id']]);
  if (!$r) erro(404, 'Ficha técnica não encontrada.');
  return [
    'receita_id' => $d['receita_id'], 'produto_id' => $r['produto_id'], 'data_planejada' => $d['data_planejada'], 'lotes' => $d['lotes'],
    'quantidade_planejada' => d_round(d_mul($r['rendimento'], $d['lotes']), 3), 'responsavel' => $d['responsavel'], 'observacoes' => $d['observacoes'],
  ];
}

Rotas::post('/producoes', function () {
  exigirPapel(...EQUIPE);
  $id = Db::inserir('producoes', dadosProducao(validar(ESQ_PRODUCAO, Req::$corpo)));
  criado();
  return ['id' => $id];
});

Rotas::put('/producoes/{id}', function ($p) {
  exigirPapel(...EQUIPE);
  $d = validar(ESQ_PRODUCAO, Req::$corpo);
  $st = Db::valor('SELECT status FROM producoes WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $p['id']]);
  if ($st === null) erro(404, 'Produção não encontrada.');
  if ($st !== 'planejada') erro(409, 'Somente produções planejadas podem ser editadas.');
  Db::atualizar('producoes', $p['id'], dadosProducao($d));
  return ['ok' => true];
});

Rotas::post('/producoes/{id}/iniciar', function ($p) {
  exigirPapel(...EQUIPE);
  $resp = trim((string)(Req::$corpo['responsavel'] ?? ''));
  $n = Db::exec("UPDATE producoes SET status = 'em_andamento', inicio_em = UTC_TIMESTAMP(), responsavel = COALESCE(:r, responsavel)
                  WHERE id = :id AND confeitaria_id = @cid AND status = 'planejada'", ['id' => $p['id'], 'r' => $resp === '' ? null : mb_substr($resp, 0, 120)]);
  if (!$n) erro(409, 'Somente produções planejadas podem ser iniciadas.');
  return ['ok' => true];
});

/** Conclusão: baixa o estoque pelas quantidades efetivamente consumidas e soma as unidades prontas ao produto. */
Rotas::post('/producoes/{id}/concluir', function ($p) {
  exigirPapel(...EQUIPE);
  $d = validar([
    'quantidade_real' => ['numero', 'min' => 0],
    'perdas' => ['numero', 'min' => 0, 'padrao' => 0],
    'responsavel' => ['textoOpc'], 'observacoes' => ['textoOpc'],
    'consumo' => ['lista', 'opcional' => true, 'item' => ['ingrediente_id' => ['uuid'], 'quantidade' => ['numero', 'min' => 0]]],
    'confirmar_negativo' => ['bool', 'padrao' => false],
  ], Req::$corpo);
  Db::um('SELECT id FROM producoes WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $p['id']]);
  $prev = consumoPrevisto($p['id']);
  $pr = $prev['producao'];
  if (!in_array($pr['status'], ['planejada', 'em_andamento'], true)) erro(409, 'Esta produção já foi concluída ou cancelada.');
  $consumo = $d['consumo'] ?? array_map(fn($c) => ['ingrediente_id' => $c['ingrediente_id'], 'quantidade' => $c['quantidade']], $prev['consumo']);
  // Verifica saldo antes de baixar qualquer coisa
  $faltas = [];
  foreach ($consumo as $c) {
    if ($c['quantidade'] <= 0) continue;
    $i = Db::um('SELECT id, nome, unidade, quantidade_atual FROM ingredientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $c['ingrediente_id']]);
    if (!$i) erro(400, 'Registro relacionado não encontrado (ingrediente_id).');
    if (d_cmp($i['quantidade_atual'], $c['quantidade']) < 0) {
      $faltas[] = ['ingrediente_id' => $i['id'], 'nome' => $i['nome'], 'unidade' => $i['unidade'], 'disponivel' => n($i['quantidade_atual']), 'necessario' => (float)$c['quantidade']];
    }
  }
  if ($faltas && !$d['confirmar_negativo']) {
    erro(409, 'Estoque insuficiente para concluir a produção. Confirme para registrar mesmo assim (o estoque ficará negativo) ou registre as compras antes.',
      ['faltas' => $faltas, 'requerConfirmacao' => true]);
  }
  $custo = '0';
  foreach ($consumo as $c) {
    if ($c['quantidade'] <= 0) continue;
    $m = movimentar(['ingrediente_id' => $c['ingrediente_id'], 'tipo' => 'saida_producao', 'quantidade' => -$c['quantidade'], 'producao_id' => $pr['id'],
      'observacoes' => 'Baixa automática por produção'], true);
    $custo = d_add($custo, d_mul($m['custo_unitario'], $c['quantidade']));
  }
  foreach (Db::todos('SELECT valor, por_unidade FROM custos_receita WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $pr['receita_id']]) as $e) {
    $custo = d_add($custo, d_mul($e['por_unidade'] ? d_mul($e['valor'], $pr['rendimento']) : num_str($e['valor']), $pr['lotes']));
  }
  Db::exec(
    "UPDATE producoes SET status = 'concluida', quantidade_real = :q, perdas = :pe, conclusao_em = UTC_TIMESTAMP(), inicio_em = COALESCE(inicio_em, UTC_TIMESTAMP()),
            responsavel = COALESCE(:r, responsavel), observacoes = COALESCE(:o, observacoes), custo_real = :c WHERE id = :id AND confeitaria_id = @cid",
    ['id' => $pr['id'], 'q' => $d['quantidade_real'], 'pe' => $d['perdas'], 'r' => $d['responsavel'], 'o' => $d['observacoes'], 'c' => d_round($custo, 4)]);
  if ($pr['produto_id'] && $d['quantidade_real'] > 0) {
    // Produto vendido em embalagem com N unidades: estoque pronto contado em unidades de venda
    // (registrado no histórico de movimentos de produtos prontos)
    $emb = Db::valor('SELECT quantidade_embalagem FROM produtos WHERE id = :id AND confeitaria_id = @cid', ['id' => $pr['produto_id']]) ?: 1;
    movimentarProduto($pr['produto_id'], d_div($d['quantidade_real'], $emb), 'producao', null, $pr['id'], 'Produção concluída');
    Db::exec("UPDATE produtos SET status = CASE WHEN status = 'esgotado' THEN 'ativo' ELSE status END WHERE id = :id AND confeitaria_id = @cid", ['id' => $pr['produto_id']]);
  }
  return ['ok' => true, 'custo_real' => m2($custo), 'faltas' => $faltas];
});

Rotas::post('/producoes/{id}/cancelar', function ($p) {
  exigirPapel(...EQUIPE);
  $n = Db::exec("UPDATE producoes SET status = 'cancelada' WHERE id = :id AND confeitaria_id = @cid AND status IN ('planejada','em_andamento')", ['id' => $p['id']]);
  if (!$n) erro(409, 'Somente produções não concluídas podem ser canceladas.');
  return ['ok' => true];
});

Rotas::del('/producoes/{id}', function ($p) {
  exigirPapel(...EQUIPE);
  $n = Db::exec("DELETE FROM producoes WHERE id = :id AND confeitaria_id = @cid AND status IN ('planejada','cancelada')", ['id' => $p['id']]);
  if (!$n) erro(409, 'Produções concluídas ou em andamento fazem parte do histórico e não podem ser excluídas.');
  return ['ok' => true];
});
