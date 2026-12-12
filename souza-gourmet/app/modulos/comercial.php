<?php
/** Pedidos (integração com financeiro e indicadores) e indicadores de clientes. */
declare(strict_types=1);

const STATUS_PEDIDO = ['recebido', 'aguardando_confirmacao', 'confirmado', 'em_producao', 'pronto', 'saiu_entrega', 'entregue', 'cancelado'];

const ESQ_PEDIDO = [
  'cliente_id' => UUIDO,
  'campanha_id' => UUIDO,
  'data' => DATA,
  'horario' => ['horaOpc'],
  'canal' => ['texto', 'max' => 40, 'padrao' => 'whatsapp'],
  'forma_pagamento' => ['textoOpc', 'max' => 60],
  'pago' => ['bool', 'padrao' => false],
  'entrega' => ['bool', 'padrao' => true],
  'endereco_entrega' => ['textoOpc'],
  'taxa_entrega' => ['dinheiro', 'padrao' => 0],
  'desconto' => ['dinheiro', 'padrao' => 0],
  'taxa_plataforma_percentual' => ['perc', 'padrao' => 0],
  'taxa_pagamento_percentual' => ['perc', 'padrao' => 0],
  'observacoes' => ['textoOpc'],
  'status' => ['enum', 'valores' => STATUS_PEDIDO, 'opcional' => true],
  'itens' => ['lista', 'min' => 1, 'msgMin' => 'adicione ao menos um produto', 'item' => [
    'produto_id' => UUIDO,
    'descricao' => ['textoOpc', 'max' => 200],
    'quantidade' => ['numero', 'positivo' => true, 'msg' => 'quantidade deve ser maior que zero'],
    'preco_unitario' => DIN,
  ]],
];

/** Total = soma dos itens − desconto + taxa de entrega. Taxas percentuais incidem sobre o total cobrado. */
function calcularTotais(array $d): array {
  $sub = '0';
  foreach ($d['itens'] as $i) $sub = d_add($sub, d_mul($i['quantidade'], $i['preco_unitario']));
  $sub = d_round($sub, 2);
  if (d_cmp($d['desconto'], $sub) > 0) erro(400, 'O desconto não pode ser maior que o valor dos produtos.');
  $total = d_add(d_sub($sub, $d['desconto']), $d['taxa_entrega']);
  $taxas = d_round(d_mul($total, d_add($d['taxa_plataforma_percentual'], $d['taxa_pagamento_percentual'])), 2);
  return [$sub, $total, $taxas];
}

function historicoPedido(string $pedidoId, ?string $anterior, string $novo, ?string $descricao): void {
  Db::inserir('historico_pedidos', ['pedido_id' => $pedidoId, 'status_anterior' => $anterior, 'status_novo' => $novo, 'descricao' => $descricao, 'usuario_id' => Ctx::$uid]);
}

/** $extras: colunas adicionais gravadas só na criação (vendedor, chave de idempotência). */
function gravarPedido(array $d, ?string $id = null, array $extras = []): string {
  checarReferencias(['cliente_id' => $d['cliente_id'], 'campanha_id' => $d['campanha_id']]);
  [$sub, $total, $taxas] = calcularTotais($d);
  $itens = [];
  $custo = '0';
  foreach ($d['itens'] as $it) {
    $descricao = $it['descricao'] ?: 'Item avulso';
    $custoUnit = '0';
    if ($it['produto_id']) {
      $p = Db::um('SELECT nome, custo_unitario FROM produtos WHERE id = :id AND confeitaria_id = @cid', ['id' => $it['produto_id']]);
      if (!$p) erro(400, 'Produto do pedido não encontrado.');
      $descricao = $p['nome'];
      $custoUnit = num_str($p['custo_unitario']);
    }
    $custo = d_add($custo, d_mul($custoUnit, $it['quantidade']));
    $itens[] = ['produto_id' => $it['produto_id'], 'descricao' => mb_substr($descricao, 0, 200), 'quantidade' => $it['quantidade'], 'preco_unitario' => $it['preco_unitario'],
      'custo_unitario' => d_round($custoUnit, 4), 'subtotal' => d_round(d_mul($it['quantidade'], $it['preco_unitario']), 2)];
  }
  $vals = [
    'cliente_id' => $d['cliente_id'], 'campanha_id' => $d['campanha_id'], 'data' => $d['data'], 'horario' => $d['horario'], 'canal' => $d['canal'],
    'forma_pagamento' => $d['forma_pagamento'], 'pago' => $d['pago'], 'entrega' => $d['entrega'], 'endereco_entrega' => $d['endereco_entrega'],
    'taxa_entrega' => $d['taxa_entrega'], 'desconto' => $d['desconto'], 'subtotal' => d_round($sub, 2), 'total' => d_round($total, 2),
    'taxa_plataforma_percentual' => $d['taxa_plataforma_percentual'], 'taxa_pagamento_percentual' => $d['taxa_pagamento_percentual'],
    'valor_taxas' => $taxas, 'custo_produtos' => d_round($custo, 4), 'observacoes' => $d['observacoes'],
  ];
  if ($id) {
    $atual = Db::um('SELECT status, estoque_status FROM pedidos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $id]);
    if ($atual === null) erro(404, 'Pedido não encontrado.');
    $st = $atual['status'];
    if ($st === 'cancelado') erro(409, 'Pedidos cancelados não podem ser editados.');
    // Itens podem mudar: devolve o que estava baixado/reservado e refaz com os itens novos
    $estoqueAntes = $atual['estoque_status'];
    if ($estoqueAntes !== 'nenhum') devolverEstoquePedido($id, 'Edição do pedido');
    Db::atualizar('pedidos', $id, $vals);
    Db::exec('DELETE FROM itens_pedido WHERE pedido_id = :p AND confeitaria_id = @cid', ['p' => $id]);
    historicoPedido($id, $st, $st, 'Pedido editado');
    $pedidoId = $id;
  } else {
    // Numeração sequencial por confeitaria: bloqueia a linha da confeitaria durante a transação
    Db::q('SELECT id FROM confeitarias WHERE id = @cid FOR UPDATE');
    $num = (int)Db::valor('SELECT COALESCE(max(numero),0)+1 FROM pedidos WHERE confeitaria_id = @cid');
    $status = $d['status'] ?? 'recebido';
    $pedidoId = Db::inserir('pedidos', $vals + ['numero' => $num, 'status' => $status] + $extras);
    historicoPedido($pedidoId, null, $status, 'Pedido registrado');
  }
  foreach ($itens as $it) Db::inserir('itens_pedido', $it + ['pedido_id' => $pedidoId]);
  if ($id) {
    if ($estoqueAntes !== 'nenhum') baixarEstoquePedido($id, $estoqueAntes === 'reservado' ? 'reserva' : 'venda');
    sincronizarEntradas($id);
  } elseif (($d['status'] ?? 'recebido') === 'entregue') aoEntregar($pedidoId);
  elseif (in_array($d['status'] ?? 'recebido', ['confirmado', 'em_producao', 'pronto', 'saiu_entrega'], true) && politicaEstoque() === 'reservar') tentarReservar($pedidoId);
  return $pedidoId;
}

/** Ajusta o estoque pronto dos produtos do pedido (sinal -1 baixa, +1 devolve). */
function ajustarEstoquePronto(string $pedidoId, int $sinal): void {
  $expr = $sinal < 0 ? 'GREATEST(0, p.estoque_pronto - x.q)' : 'p.estoque_pronto + x.q';
  Db::exec("UPDATE produtos p JOIN (SELECT produto_id, sum(quantidade) q FROM itens_pedido WHERE pedido_id = :pe AND confeitaria_id = @cid AND produto_id IS NOT NULL GROUP BY produto_id) x
              ON p.id = x.produto_id SET p.estoque_pronto = $expr WHERE p.confeitaria_id = @cid", ['pe' => $pedidoId]);
}

/** Ao entregar: gera as entradas financeiras (vendas + taxa de entrega) e baixa o estoque de produtos prontos (uma única vez). */
function aoEntregar(string $pedidoId): void {
  sincronizarEntradas($pedidoId);
  $st = Db::valor('SELECT estoque_status FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $pedidoId]);
  if ($st === 'nenhum') baixarEstoquePedido($pedidoId, 'venda');
  elseif ($st === 'reservado') Db::exec("UPDATE pedidos SET estoque_status = 'baixado' WHERE id = :id AND confeitaria_id = @cid", ['id' => $pedidoId]);
}

/** Mantém as entradas automáticas coerentes com o pedido (valor, data, pagamento e status). */
function sincronizarEntradas(string $pedidoId): void {
  $p = Db::um('SELECT * FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $pedidoId]);
  if (!$p) return;
  $existentes = Db::todos('SELECT id, categoria FROM entradas WHERE pedido_id = :p AND automatica = 1 AND confeitaria_id = @cid', ['p' => $pedidoId]);
  if ($p['status'] !== 'entregue') {
    if ($existentes) Db::exec("UPDATE entradas SET status = 'cancelado' WHERE pedido_id = :p AND automatica = 1 AND confeitaria_id = @cid", ['p' => $pedidoId]);
    return;
  }
  $status = $p['pago'] ? 'recebido' : 'a_receber';
  $partes = [
    ['categoria' => 'Venda de produtos', 'valor' => d_sub($p['subtotal'], $p['desconto']), 'desc' => "Pedido nº {$p['numero']} — produtos"],
    ['categoria' => 'Taxas de entrega', 'valor' => num_str($p['taxa_entrega']), 'desc' => "Pedido nº {$p['numero']} — taxa de entrega"],
  ];
  foreach ($partes as $parte) {
    $ex = null;
    foreach ($existentes as $e) if ($e['categoria'] === $parte['categoria']) { $ex = $e; break; }
    if (d_cmp($parte['valor'], 0) <= 0) {
      if ($ex) Db::exec("UPDATE entradas SET status = 'cancelado' WHERE id = :id AND confeitaria_id = @cid", ['id' => $ex['id']]);
      continue;
    }
    $dados = ['valor' => d_round($parte['valor'], 2), 'data' => $p['data'], 'status' => $status, 'forma_pagamento' => $p['forma_pagamento'], 'canal' => $p['canal'], 'descricao' => $parte['desc']];
    if ($ex) Db::atualizar('entradas', $ex['id'], $dados);
    else Db::inserir('entradas', $dados + ['categoria' => $parte['categoria'], 'pedido_id' => $pedidoId, 'automatica' => 1]);
  }
}

Rotas::get('/pedidos', function () {
  exigirPapel(...EQUIPE);
  $w = ['p.confeitaria_id = @cid'];
  $q = [];
  if (dataValida(Req::q('de'))) { $q['de'] = Req::q('de'); $w[] = 'p.data >= :de'; }
  if (dataValida(Req::q('ate'))) { $q['ate'] = Req::q('ate'); $w[] = 'p.data <= :ate'; }
  if (Req::q('status') !== null) { $q['st'] = Req::q('status'); $w[] = 'p.status = :st'; }
  if (Req::q('cliente_id') !== null) { $q['cli'] = Req::q('cliente_id'); $w[] = 'p.cliente_id = :cli'; }
  if (Req::q('canal') !== null) { $q['can'] = Req::q('canal'); $w[] = 'p.canal = :can'; }
  if (Req::q('abertos') !== null) $w[] = "p.status IN ('" . implode("','", STATUS_ABERTOS) . "')";
  if (Req::q('busca') !== null) {
    $q['b'] = (string)Req::q('busca'); $q['bl'] = '%' . Req::q('busca') . '%';
    $w[] = '(CAST(p.numero AS CHAR) = :b OR c.nome LIKE :bl)';
  }
  $rows = Db::todos(
    'SELECT p.*, c.nome AS cliente_nome, c.telefone AS cliente_telefone, cp.nome AS campanha_nome, v.nome AS vendedor_nome
       FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN campanhas cp ON cp.id = p.campanha_id LEFT JOIN usuarios v ON v.id = p.vendedor_id
      WHERE ' . implode(' AND ', $w) . ' ORDER BY p.data DESC, p.horario IS NULL, p.horario DESC, p.numero DESC LIMIT 1000', $q);
  if (!$rows) return [];
  $ids = array_column($rows, 'id');
  $ph = implode(',', array_map(fn($i) => ':i' . $i, array_keys($ids)));
  $params = [];
  foreach ($ids as $k => $v) $params['i' . $k] = $v;
  $itens = [];
  foreach (Db::todos("SELECT pedido_id, descricao, quantidade, preco_unitario FROM itens_pedido WHERE confeitaria_id = @cid AND pedido_id IN ($ph)", $params) as $it) {
    $pid = $it['pedido_id']; unset($it['pedido_id']);
    $itens[$pid][] = $it;
  }
  foreach ($rows as &$r) $r['itens'] = $itens[$r['id']] ?? null;
  return $rows;
});

Rotas::get('/pedidos/{id}', function ($a) {
  exigirPapel(...EQUIPE);
  $p = Db::um('SELECT p.*, c.nome AS cliente_nome, v.nome AS vendedor_nome FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN usuarios v ON v.id = p.vendedor_id
                WHERE p.id = :id AND p.confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  $p['itens'] = Db::todos('SELECT * FROM itens_pedido WHERE pedido_id = :p AND confeitaria_id = @cid', ['p' => $p['id']]);
  $p['historico'] = Db::todos('SELECT h.*, u.nome AS usuario_nome FROM historico_pedidos h LEFT JOIN usuarios u ON u.id = h.usuario_id
                                WHERE h.pedido_id = :p AND h.confeitaria_id = @cid ORDER BY h.data', ['p' => $p['id']]);
  $p['entradas'] = Db::todos('SELECT * FROM entradas WHERE pedido_id = :p AND confeitaria_id = @cid ORDER BY categoria', ['p' => $p['id']]);
  $p['cancelamento'] = Db::um('SELECT c.*, u.nome AS usuario_nome FROM cancelamentos c LEFT JOIN usuarios u ON u.id = c.usuario_id WHERE c.pedido_id = :p AND c.confeitaria_id = @cid', ['p' => $p['id']]);
  $p['margem_contribuicao'] = m2(d_sub(d_sub($p['total'], $p['custo_produtos']), $p['valor_taxas']));
  return $p;
});

Rotas::post('/pedidos', function () {
  exigirPapel(...EQUIPE);
  $id = gravarPedido(validar(ESQ_PEDIDO, Req::$corpo));
  criado();
  return ['id' => $id];
});

Rotas::put('/pedidos/{id}', function ($a) {
  exigirPapel(...EQUIPE);
  gravarPedido(validar(ESQ_PEDIDO, Req::$corpo), $a['id']);
  return ['id' => $a['id']];
});

Rotas::post('/pedidos/{id}/status', function ($a) {
  exigirPapel(...EQUIPE);
  $d = validar(['status' => ['enum', 'valores' => STATUS_PEDIDO], 'motivo' => ['textoOpc', 'max' => 255]], Req::$corpo);
  $id = $a['id'];
  if (!permitido('alterar_status_pedido')) erro(403, 'Seu perfil não tem permissão para alterar o status de pedidos.');
  // Cancelamento: exige motivo e permissão própria, registra estorno e devolução de estoque
  if ($d['status'] === 'cancelado') {
    if (Db::valor('SELECT status FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]) === 'cancelado') return ['ok' => true];
    return cancelarPedido($id, Req::$corpo);
  }
  $atual = Db::valor('SELECT status FROM pedidos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $id]);
  if ($atual === null) erro(404, 'Pedido não encontrado.');
  if ($atual === $d['status']) return ['ok' => true];
  if ($atual === 'cancelado') erro(409, 'Pedido cancelado não pode mudar de status. Registre um novo pedido.');
  Db::exec('UPDATE pedidos SET status = :s WHERE id = :id AND confeitaria_id = @cid', ['id' => $id, 's' => $d['status']]);
  historicoPedido($id, $atual, $d['status'], $d['motivo']);
  if ($d['status'] === 'entregue') aoEntregar($id);
  else {
    // Saiu de "entregue": devolve os produtos ao estoque pronto e estorna as entradas
    if ($atual === 'entregue') devolverEstoquePedido($id, 'Pedido voltou de "entregue" para outro status');
    if (in_array($d['status'], ['confirmado', 'em_producao', 'pronto', 'saiu_entrega'], true) && politicaEstoque() === 'reservar'
        && Db::valor('SELECT estoque_status FROM pedidos WHERE id = :id', ['id' => $id]) === 'nenhum') tentarReservar($id);
    sincronizarEntradas($id);
  }
  return ['ok' => true];
});

Rotas::post('/pedidos/{id}/pagamento', function ($a) {
  exigirPapel(...EQUIPE);
  $d = validar(['pago' => ['bool'], 'forma_pagamento' => ['textoOpc', 'max' => 60]], Req::$corpo);
  $p = Db::um('SELECT id, status FROM pedidos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $a['id']]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  Db::exec('UPDATE pedidos SET pago = :pg, forma_pagamento = COALESCE(:f, forma_pagamento) WHERE id = :id AND confeitaria_id = @cid',
    ['id' => $a['id'], 'pg' => $d['pago'], 'f' => $d['forma_pagamento']]);
  sincronizarEntradas($a['id']);
  historicoPedido($a['id'], $p['status'], $p['status'], $d['pago'] ? 'Pagamento recebido' : 'Pagamento marcado como pendente');
  return ['ok' => true];
});

Rotas::del('/pedidos/{id}', function ($a) {
  exigirPapel('admin');
  $st = Db::valor('SELECT status FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  if ($st === null) erro(404, 'Pedido não encontrado.');
  if ($st === 'entregue') erro(409, 'Pedidos entregues compõem o faturamento e não podem ser excluídos. Use “Cancelar”.');
  if ($st === 'cancelado' && Db::valor('SELECT 1 FROM cancelamentos WHERE pedido_id = :p', ['p' => $a['id']])) erro(409, 'Pedidos cancelados ficam no histórico (registro do cancelamento) e não podem ser excluídos.');
  devolverEstoquePedido($a['id'], 'Pedido excluído'); // libera reserva, se houver
  Db::exec('DELETE FROM entradas WHERE pedido_id = :p AND automatica = 1 AND confeitaria_id = @cid', ['p' => $a['id']]);
  Db::exec('DELETE FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  return ['ok' => true];
});

// ===================================================================== CLIENTES — indicadores
Rotas::get('/clientes-indicadores', function () {
  exigirPapel(...EQUIPE);
  $hoje = hojeSP();
  $de = dataValida(Req::q('de')) ? Req::q('de') : inicioMes($hoje);
  $ate = dataValida(Req::q('ate')) ? Req::q('ate') : $hoje;
  $ped = "SELECT cliente_id, data, total FROM pedidos WHERE confeitaria_id = @cid AND status = 'entregue' AND cliente_id IS NOT NULL";
  $primeira = "SELECT cliente_id, min(data) AS d FROM ($ped) a GROUP BY cliente_id";
  $periodo = "SELECT cliente_id, count(*) AS qtd, sum(total) AS total FROM ($ped) b WHERE data BETWEEN :de AND :ate GROUP BY cliente_id";
  $r = Db::um(
    "SELECT (SELECT count(*) FROM clientes WHERE confeitaria_id = @cid) AS total_clientes,
            (SELECT count(*) FROM ($primeira) pr WHERE d BETWEEN :de AND :ate) AS novos,
            (SELECT count(*) FROM ($periodo) pe JOIN ($primeira) pr ON pr.cliente_id = pe.cliente_id WHERE pr.d < :de OR pe.qtd >= 2) AS recorrentes,
            (SELECT count(*) FROM ($periodo) pe) AS compradores,
            COALESCE((SELECT avg(total) FROM ($periodo) pe),0) AS valor_medio_cliente,
            COALESCE((SELECT avg(qtd) FROM ($periodo) pe),0) AS frequencia_media", ['de' => $de, 'ate' => $ate]);
  return ['de' => $de, 'ate' => $ate, 'total_clientes' => (int)$r['total_clientes'], 'novos' => (int)$r['novos'], 'recorrentes' => (int)$r['recorrentes'],
    'compradores' => (int)$r['compradores'], 'valor_medio_cliente' => n($r['valor_medio_cliente']), 'frequencia_media' => n($r['frequencia_media'])];
});
