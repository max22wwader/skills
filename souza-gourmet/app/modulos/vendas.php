<?php
/**
 * Vendas no balcão (PDV), comprovante, cancelamentos com estorno, estoque de produtos prontos
 * (movimentos, perdas, avarias, ajustes, reservas) e solicitações com aprovação do administrador.
 * Regras de estoque integradas: venda baixa; pedido reserva ou baixa conforme a política; cancelamento devolve;
 * produção soma; o campo pedidos.estoque_status impede baixa ou devolução em dobro.
 */
declare(strict_types=1);

const FORMAS_PAGAMENTO_PADRAO = [
  ['codigo' => 'dinheiro', 'nome' => 'Dinheiro', 'taxa' => 0, 'ativo' => true],
  ['codigo' => 'pix', 'nome' => 'Pix', 'taxa' => 0, 'ativo' => true],
  ['codigo' => 'debito', 'nome' => 'Cartão de débito', 'taxa' => 0, 'ativo' => true],
  ['codigo' => 'credito', 'nome' => 'Cartão de crédito', 'taxa' => 0, 'ativo' => true],
];
function formasPagamento(bool $somenteAtivas = true): array {
  $f = Db::valor('SELECT formas_pagamento FROM confeitarias WHERE id = @cid');
  $lista = is_array($f) && $f ? $f : FORMAS_PAGAMENTO_PADRAO;
  return array_values(array_filter($lista, fn($x) => !$somenteAtivas || !empty($x['ativo'])));
}
function formaPagamento(string $codigo): array {
  foreach (formasPagamento() as $f) if ($f['codigo'] === $codigo) return $f;
  erro(400, 'Forma de pagamento inválida ou desativada.');
}

// ===================================================================== ESTOQUE DE PRODUTOS PRONTOS
/** Altera o estoque pronto e registra o movimento. Saídas nunca deixam o saldo negativo. Devolve a quantidade aplicada. */
function movimentarProduto(string $produtoId, string $delta, string $tipo, ?string $pedidoId = null, ?string $producaoId = null, ?string $motivo = null): string {
  $p = Db::um('SELECT id, estoque_pronto FROM produtos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $produtoId]);
  if (!$p) erro(404, 'Produto não encontrado.');
  $novo = d_add($p['estoque_pronto'], $delta);
  if (d_cmp($novo, 0) < 0) $novo = '0';
  $aplicado = d_sub($novo, $p['estoque_pronto']);
  Db::exec('UPDATE produtos SET estoque_pronto = :q WHERE id = :id AND confeitaria_id = @cid', ['id' => $produtoId, 'q' => d_round($novo, 3)]);
  Db::inserir('movimentacoes_produtos', ['produto_id' => $produtoId, 'tipo' => $tipo, 'quantidade' => d_round($aplicado, 3), 'saldo_apos' => d_round($novo, 3),
    'pedido_id' => $pedidoId, 'producao_id' => $producaoId, 'usuario_id' => Ctx::$uid, 'motivo' => $motivo]);
  return $aplicado;
}

function itensAgrupadosPedido(string $pedidoId): array {
  return Db::todos('SELECT produto_id, sum(quantidade) q FROM itens_pedido WHERE pedido_id = :p AND confeitaria_id = @cid AND produto_id IS NOT NULL GROUP BY produto_id', ['p' => $pedidoId]);
}
/** Baixa (venda) ou reserva o estoque do pedido uma única vez. */
function baixarEstoquePedido(string $pedidoId, string $tipo): void {
  foreach (itensAgrupadosPedido($pedidoId) as $i) movimentarProduto($i['produto_id'], d_sub(0, $i['q']), $tipo, $pedidoId, null, $tipo === 'reserva' ? 'Reserva para pedido' : 'Venda');
  Db::exec('UPDATE pedidos SET estoque_status = :s WHERE id = :id AND confeitaria_id = @cid', ['id' => $pedidoId, 's' => $tipo === 'reserva' ? 'reservado' : 'baixado']);
}
/** Devolve ao estoque o que o pedido baixou/reservou (somente se havia baixa/reserva). */
function devolverEstoquePedido(string $pedidoId, string $motivo): void {
  $st = Db::valor('SELECT estoque_status FROM pedidos WHERE id = :id AND confeitaria_id = @cid', ['id' => $pedidoId]);
  if ($st === 'nenhum' || $st === null) return;
  foreach (itensAgrupadosPedido($pedidoId) as $i) movimentarProduto($i['produto_id'], num_str($i['q']), 'devolucao', $pedidoId, null, $motivo);
  Db::exec("UPDATE pedidos SET estoque_status = 'nenhum' WHERE id = :id AND confeitaria_id = @cid", ['id' => $pedidoId]);
}
/** Faltas de estoque pronto para um conjunto de itens [produto_id => quantidade]. */
function faltasEstoque(array $qtds): array {
  $faltas = [];
  foreach ($qtds as $pid => $q) {
    $p = Db::um('SELECT id, nome, estoque_pronto FROM produtos WHERE id = :id AND confeitaria_id = @cid', ['id' => $pid]);
    if ($p && d_cmp($p['estoque_pronto'], $q) < 0) $faltas[] = ['produto_id' => $p['id'], 'nome' => $p['nome'], 'disponivel' => n($p['estoque_pronto']), 'necessario' => (float)$q];
  }
  return $faltas;
}
/** Política "reservar": ao confirmar, reserva o estoque se houver para todos os itens. */
function tentarReservar(string $pedidoId): void {
  $q = [];
  foreach (itensAgrupadosPedido($pedidoId) as $i) $q[$i['produto_id']] = $i['q'];
  if (!$q) return;
  if (faltasEstoque($q)) {
    historicoPedido($pedidoId, null, Db::valor('SELECT status FROM pedidos WHERE id = :id', ['id' => $pedidoId]), 'Estoque pronto insuficiente para reservar: a baixa será feita na entrega');
    return;
  }
  baixarEstoquePedido($pedidoId, 'reserva');
}
function politicaEstoque(): string {
  return (string)(Db::valor('SELECT politica_estoque_pedido FROM confeitarias WHERE id = @cid') ?? 'baixar_na_entrega');
}

// ===================================================================== CANCELAMENTO
/**
 * Cancela venda/pedido: exige motivo e permissão (ou autorização do administrador). Nada é apagado:
 * registra pedido original, responsável, data, motivo, valor estornado e itens; estorna o financeiro e
 * (se escolhido) devolve os produtos ao estoque.
 */
function cancelarPedido(string $id, array $c, bool $peloCliente = false): array {
  $d = validar([
    'motivo' => T(500, 5, 'informe o motivo do cancelamento (mínimo 5 caracteres)'),
    'valor_estornado' => ['dinheiroOpc'], 'devolver_estoque' => ['bool', 'padrao' => true],
  ], $c);
  // O próprio cliente só cancela pedidos ainda não confirmados (conferido pela rota da loja)
  $autorizador = ($peloCliente || permitido('cancelar_venda')) ? Ctx::$uid : autorizacaoAdministrador($c['autorizacao'] ?? null);
  if (!$autorizador) erro(403, 'Cancelamento requer autorização do administrador.', ['requerAutorizacao' => true]);
  $p = Db::um('SELECT * FROM pedidos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $id]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  if ($p['status'] === 'cancelado') erro(409, 'Este pedido já está cancelado.');
  $estorno = $d['valor_estornado'] ?? ($p['pago'] ? $p['total'] : 0);
  if (d_cmp($estorno, $p['total']) > 0) erro(400, 'O valor estornado não pode ser maior que o total do pedido.');
  if (!$p['pago'] && d_cmp($estorno, 0) > 0) erro(400, 'Pedido não pago: não há valor a estornar.');
  $itens = Db::todos('SELECT produto_id, descricao, quantidade, preco_unitario, subtotal FROM itens_pedido WHERE pedido_id = :p AND confeitaria_id = @cid', ['p' => $id]);
  Db::exec("UPDATE pedidos SET status = 'cancelado', cancelado_em = UTC_TIMESTAMP() WHERE id = :id AND confeitaria_id = @cid", ['id' => $id]);
  historicoPedido($id, $p['status'], 'cancelado', mb_substr('Cancelado: ' . $d['motivo'], 0, 255));
  $devolveu = false;
  if ($p['estoque_status'] !== 'nenhum' && $d['devolver_estoque']) { devolverEstoquePedido($id, 'Cancelamento: ' . mb_substr($d['motivo'], 0, 200)); $devolveu = true; }
  sincronizarEntradas($id); // entradas automáticas da venda passam a "cancelado" (estorno no financeiro)
  $retido = d_sub($p['pago'] ? $p['total'] : 0, $estorno);
  if (d_cmp($retido, 0) > 0) {
    // Valor pago e não devolvido ao cliente continua sendo receita da confeitaria
    Db::inserir('entradas', ['descricao' => "Pedido nº {$p['numero']} — valor retido no cancelamento", 'categoria' => 'Retenção em cancelamento',
      'valor' => d_round($retido, 2), 'data' => hojeSP(), 'status' => 'recebido', 'forma_pagamento' => $p['forma_pagamento'], 'canal' => $p['canal'], 'pedido_id' => $id]);
  }
  if (d_cmp($estorno, 0) > 0) Db::exec("UPDATE pagamentos SET status = 'estornado' WHERE pedido_id = :p AND confeitaria_id = @cid AND status = 'aprovado'", ['p' => $id]);
  $cid = Db::inserir('cancelamentos', ['pedido_id' => $id, 'usuario_id' => Ctx::$uid, 'autorizado_por' => $autorizador === Ctx::$uid ? null : $autorizador,
    'motivo' => $d['motivo'], 'valor_original' => $p['total'], 'valor_estornado' => d_round($estorno, 2), 'devolveu_estoque' => $devolveu,
    'itens' => $itens, 'status_anterior' => $p['status']]);
  auditar('cancelar_pedido', 'pedidos', $id, $d['motivo'], ['numero' => $p['numero'], 'valor_estornado' => (float)$estorno, 'devolveu_estoque' => $devolveu, 'autorizado_por' => $autorizador]);
  return ['ok' => true, 'cancelamento_id' => $cid, 'valor_estornado' => m2($estorno), 'devolveu_estoque' => $devolveu];
}
Rotas::post('/pedidos/{id}/cancelar', function ($a) {
  exigirPapel(...EQUIPE);
  return cancelarPedido($a['id'], Req::$corpo);
});
Rotas::get('/cancelamentos', function () {
  exigirPapel('admin');
  [$de, $ate] = periodo();
  return Db::todos('SELECT c.*, p.numero, p.data AS data_pedido, p.canal, u.nome AS usuario_nome, a.nome AS autorizado_por_nome
                      FROM cancelamentos c JOIN pedidos p ON p.id = c.pedido_id LEFT JOIN usuarios u ON u.id = c.usuario_id LEFT JOIN usuarios a ON a.id = c.autorizado_por
                     WHERE c.confeitaria_id = @cid AND ' . dataLocal('c.created_at') . ' BETWEEN :de AND :ate ORDER BY c.created_at DESC', ['de' => $de, 'ate' => $ate]);
});

// ===================================================================== PDV (venda no balcão)
Rotas::get('/pdv/produtos', function () {
  exigirPapel(...EQUIPE);
  $p = [];
  $w = "confeitaria_id = @cid AND status = 'ativo'";
  if (Req::q('busca')) { $p['b'] = '%' . Req::q('busca') . '%'; $w .= ' AND (nome LIKE :b OR codigo LIKE :b)'; }
  return Db::todos("SELECT id, nome, codigo, foto_url, preco_venda, preco_promocional, estoque_pronto, estoque_minimo,
                           CASE WHEN preco_promocional IS NOT NULL AND preco_promocional > 0 THEN preco_promocional ELSE preco_venda END AS preco
                      FROM produtos WHERE $w ORDER BY destaque DESC, ordem, nome LIMIT 300", $p);
});
Rotas::get('/pdv/formas-pagamento', function () { exigirPapel(...EQUIPE); return formasPagamento(); });

Rotas::post('/pdv/vendas', function () {
  exigirPapel(...EQUIPE);
  $c = Req::$corpo;
  $d = validar([
    'cliente_id' => UUIDO,
    'cliente_novo' => ['json', 'opcional' => true],
    'itens' => ['lista', 'min' => 1, 'msgMin' => 'adicione ao menos um produto', 'item' => [
      'produto_id' => UUIDR('produto inválido'), 'quantidade' => ['numero', 'positivo' => true, 'max' => 100000, 'msg' => 'quantidade deve ser maior que zero'],
    ]],
    'desconto' => ['dinheiro', 'padrao' => 0],
    'forma_pagamento' => T(30, 1, 'escolha a forma de pagamento'),
    'valor_recebido' => ['dinheiroOpc'],
    'observacoes' => ['textoOpc', 'max' => 1000],
    'chave_idempotencia' => UUIDO,
  ], $c);
  // Proteção contra venda duplicada (duplo clique / reenvio)
  if ($d['chave_idempotencia'] && ($ex = Db::um('SELECT id, numero, total FROM pedidos WHERE confeitaria_id = @cid AND chave_idempotencia = :k', ['k' => $d['chave_idempotencia']]))) {
    return ['id' => $ex['id'], 'numero' => $ex['numero'], 'total' => $ex['total'], 'duplicada' => true];
  }
  $forma = formaPagamento($d['forma_pagamento']);
  // Cadastro rápido de cliente
  if (!$d['cliente_id'] && is_array($d['cliente_novo'] ?? null) && !empty($d['cliente_novo']['nome'])) {
    $cn = validar(['nome' => T(120, 2), 'telefone' => ['textoOpc', 'max' => 60]], $d['cliente_novo']);
    $d['cliente_id'] = Db::inserir('clientes', $cn);
  }
  // Preço sempre do cadastro (o navegador não define preço)
  $itens = []; $qtds = []; $sub = '0';
  foreach ($d['itens'] as $it) {
    $p = Db::um("SELECT id, nome, status, preco_venda, preco_promocional FROM produtos WHERE id = :id AND confeitaria_id = @cid", ['id' => $it['produto_id']]);
    if (!$p) erro(400, 'Produto não encontrado.');
    if ($p['status'] !== 'ativo') erro(400, "O produto {$p['nome']} não está ativo para venda.");
    $preco = ($p['preco_promocional'] ?? 0) > 0 ? $p['preco_promocional'] : $p['preco_venda'];
    if ($preco <= 0) erro(400, "O produto {$p['nome']} está sem preço de venda.");
    $itens[] = ['produto_id' => $p['id'], 'descricao' => null, 'quantidade' => $it['quantidade'], 'preco_unitario' => $preco];
    $qtds[$p['id']] = d_add($qtds[$p['id']] ?? 0, $it['quantidade']);
    $sub = d_add($sub, d_mul($it['quantidade'], $preco));
  }
  $autorizador = null;
  $precisa = [];
  $limite = d_mul(d_round($sub, 2), permissoesFuncionario()['desconto_maximo']);
  if (Ctx::$papel !== 'admin' && d_cmp($d['desconto'], d_round($limite, 2)) > 0) $precisa[] = 'desconto acima do limite (' . number_format(permissoesFuncionario()['desconto_maximo'] * 100, 0) . '%)';
  $faltas = faltasEstoque($qtds);
  if ($faltas && !permitido('vender_sem_estoque')) $precisa[] = 'venda acima do estoque pronto';
  if ($precisa) {
    $autorizador = autorizacaoAdministrador($c['autorizacao'] ?? null);
    if (!$autorizador) erro(409, 'Esta venda precisa de autorização do administrador: ' . implode(' e ', $precisa) . '.', ['faltas' => $faltas, 'requerAutorizacao' => true]);
  }
  $agora = (new DateTimeImmutable('now', tzLocal()));
  $id = gravarPedido([
    'cliente_id' => $d['cliente_id'], 'campanha_id' => null, 'data' => $agora->format('Y-m-d'), 'horario' => $agora->format('H:i:s'), 'canal' => 'presencial',
    'forma_pagamento' => $forma['codigo'], 'pago' => true, 'entrega' => false, 'endereco_entrega' => null, 'taxa_entrega' => 0, 'desconto' => $d['desconto'],
    'taxa_plataforma_percentual' => 0, 'taxa_pagamento_percentual' => (float)($forma['taxa'] ?? 0), 'observacoes' => $d['observacoes'], 'status' => 'entregue', 'itens' => $itens,
  ], null, ['vendedor_id' => Ctx::$uid, 'chave_idempotencia' => $d['chave_idempotencia']]);
  $p = Db::um('SELECT numero, total FROM pedidos WHERE id = :id', ['id' => $id]);
  if ($autorizador && $autorizador !== Ctx::$uid) auditar('autorizar_venda', 'pedidos', $id, implode('; ', $precisa), ['autorizado_por' => $autorizador, 'faltas' => $faltas, 'desconto' => $d['desconto']]);
  $troco = null;
  if ($forma['codigo'] === 'dinheiro' && $d['valor_recebido'] !== null) {
    if (d_cmp($d['valor_recebido'], $p['total']) < 0) erro(400, 'O valor recebido é menor que o total da venda.');
    $troco = m2(d_sub($d['valor_recebido'], $p['total']));
  }
  criado();
  return ['id' => $id, 'numero' => $p['numero'], 'total' => $p['total'], 'troco' => $troco];
});

Rotas::get('/pedidos/{id}/comprovante', function ($a) {
  exigirPapel(...EQUIPE);
  $p = Db::um('SELECT p.*, c.nome AS cliente_nome, c.telefone AS cliente_telefone, v.nome AS vendedor_nome
                 FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN usuarios v ON v.id = p.vendedor_id
                WHERE p.id = :id AND p.confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  $p['itens'] = Db::todos('SELECT descricao, quantidade, preco_unitario, subtotal FROM itens_pedido WHERE pedido_id = :p AND confeitaria_id = @cid', ['p' => $p['id']]);
  $p['confeitaria'] = Db::um('SELECT nome, slogan, whatsapp, instagram, endereco_retirada FROM confeitarias WHERE id = @cid');
  $p['cancelamento'] = Db::um('SELECT motivo, valor_estornado, created_at FROM cancelamentos WHERE pedido_id = :p AND confeitaria_id = @cid', ['p' => $p['id']]);
  return $p;
});

Rotas::get('/pdv/minhas-vendas', function () {
  exigirPapel(...EQUIPE);
  $data = dataValida(Req::q('data')) ? Req::q('data') : hojeSP();
  return Db::todos("SELECT p.id, p.numero, p.horario, p.total, p.forma_pagamento, p.status, c.nome AS cliente_nome
                      FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id
                     WHERE p.confeitaria_id = @cid AND p.vendedor_id = @uid AND p.data = :d ORDER BY p.numero DESC", ['d' => $data]);
});

// ===================================================================== CONFIGURAÇÃO DE VENDAS (administrador)
Rotas::get('/vendas/configuracao', function () {
  exigirPapel(...EQUIPE);
  $c = Db::um('SELECT politica_estoque_pedido, chave_pix, custo_hora_mao_obra, taxas_fixas_padrao FROM confeitarias WHERE id = @cid');
  return $c + ['formas_pagamento' => formasPagamento(false), 'permissoes' => permissoesFuncionario()];
});
Rotas::put('/vendas/configuracao', function () {
  exigirPapel('admin');
  $d = validar([
    'politica_estoque_pedido' => ['enum', 'valores' => ['baixar_na_entrega', 'reservar']],
    'chave_pix' => ['textoOpc', 'max' => 140],
    'formas_pagamento' => ['lista', 'min' => 1, 'msgMin' => 'mantenha ao menos uma forma de pagamento', 'item' => [
      'codigo' => ['texto', 'max' => 30], 'nome' => T(60), 'taxa' => ['perc', 'padrao' => 0], 'ativo' => ['bool', 'padrao' => true],
    ]],
  ], Req::$corpo);
  $codigos = array_column($d['formas_pagamento'], 'codigo');
  if (count($codigos) !== count(array_unique($codigos))) erro(400, 'Dados inválidos. Códigos de forma de pagamento repetidos.');
  foreach ($codigos as $cod) if (!preg_match('/^[a-z0-9_]+$/', $cod)) erro(400, 'Dados inválidos. Código da forma de pagamento: use letras minúsculas, números e _.');
  Db::exec('UPDATE confeitarias SET politica_estoque_pedido = :p, chave_pix = :x, formas_pagamento = :f WHERE id = @cid',
    ['p' => $d['politica_estoque_pedido'], 'x' => $d['chave_pix'], 'f' => json_encode($d['formas_pagamento'], JSON_UNESCAPED_UNICODE)]);
  auditar('alterar_config_vendas', 'confeitarias', Ctx::$cid, null, $d);
  return ['ok' => true];
});

// ===================================================================== PAINEL DE ESTOQUE DE PRODUTOS
Rotas::get('/estoque-produtos', function () {
  exigirPapel(...EQUIPE);
  return Db::todos("SELECT p.id, p.nome, p.codigo, p.status, p.estoque_pronto, p.estoque_minimo, p.foto_url,
                           COALESCE((SELECT sum(i.quantidade) FROM itens_pedido i JOIN pedidos pe ON pe.id = i.pedido_id
                                      WHERE i.produto_id = p.id AND pe.confeitaria_id = @cid AND pe.estoque_status = 'reservado' AND pe.status NOT IN ('entregue','cancelado')), 0) AS reservado,
                           (SELECT max(m.created_at) FROM movimentacoes_produtos m WHERE m.produto_id = p.id) AS ultimo_movimento,
                           CASE WHEN p.estoque_pronto <= 0 THEN 'esgotado' WHEN p.estoque_pronto < p.estoque_minimo THEN 'baixo' ELSE 'ok' END AS situacao
                      FROM produtos p WHERE p.confeitaria_id = @cid AND p.status IN ('ativo','esgotado')
                     ORDER BY FIELD(CASE WHEN p.estoque_pronto <= 0 THEN 'esgotado' WHEN p.estoque_pronto < p.estoque_minimo THEN 'baixo' ELSE 'ok' END, 'esgotado','baixo','ok'), p.nome");
});
Rotas::get('/estoque-produtos/movimentos', function () {
  exigirPapel(...EQUIPE);
  $w = ['m.confeitaria_id = @cid'];
  $p = [];
  if (Req::q('produto_id')) { $p['pr'] = Req::q('produto_id'); $w[] = 'm.produto_id = :pr'; }
  if (Req::q('tipo')) { $p['t'] = Req::q('tipo'); $w[] = 'm.tipo = :t'; }
  if (dataValida(Req::q('de'))) { $p['de'] = Req::q('de'); $w[] = dataLocal('m.created_at') . ' >= :de'; }
  if (dataValida(Req::q('ate'))) { $p['ate'] = Req::q('ate'); $w[] = dataLocal('m.created_at') . ' <= :ate'; }
  return Db::todos('SELECT m.*, pr.nome AS produto_nome, u.nome AS usuario_nome, pe.numero AS pedido_numero
                      FROM movimentacoes_produtos m JOIN produtos pr ON pr.id = m.produto_id LEFT JOIN usuarios u ON u.id = m.usuario_id LEFT JOIN pedidos pe ON pe.id = m.pedido_id
                     WHERE ' . implode(' AND ', $w) . ' ORDER BY m.created_at DESC LIMIT 1000', $p);
});

const ESQ_AJUSTE_PRODUTO = [
  'produto_id' => ['uuid', 'msg' => 'selecione o produto'],
  'tipo' => ['enum', 'valores' => ['perda', 'avaria', 'ajuste', 'reposicao']],
  'quantidade' => ['numero', 'min' => 0, 'max' => 1000000, 'msg' => 'informe a quantidade'],
  'motivo' => ['texto', 'max' => 500, 'min' => 3, 'msg' => 'informe o motivo'],
];
/** Executa o ajuste: perda/avaria retiram, reposição soma, ajuste define a contagem física. */
function executarAjusteProduto(array $d, ?string $responsavel = null): array {
  checarReferencias(['produto_id' => $d['produto_id']]);
  $atual = Db::valor('SELECT estoque_pronto FROM produtos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $d['produto_id']]);
  $delta = match ($d['tipo']) {
    'perda', 'avaria' => d_sub(0, $d['quantidade']),
    'reposicao' => num_str($d['quantidade']),
    'ajuste' => d_sub($d['quantidade'], $atual),
  };
  if (in_array($d['tipo'], ['perda', 'avaria', 'reposicao'], true) && d_cmp($d['quantidade'], 0) <= 0) erro(400, 'Dados inválidos. quantidade: deve ser maior que zero');
  if (in_array($d['tipo'], ['perda', 'avaria'], true) && d_cmp($d['quantidade'], $atual) > 0) erro(409, 'A quantidade informada é maior que o estoque pronto (' . n($atual) . ').');
  $motivo = $d['motivo'] . ($responsavel ? " (solicitado por $responsavel)" : '');
  $aplicado = movimentarProduto($d['produto_id'], $delta, $d['tipo'], null, null, $motivo);
  auditar('ajustar_estoque_produto', 'produtos', $d['produto_id'], $motivo, ['tipo' => $d['tipo'], 'quantidade' => (float)$aplicado, 'anterior' => $atual]);
  return ['ok' => true, 'aplicado' => (float)$aplicado];
}
Rotas::post('/estoque-produtos/movimentos', function () {
  exigirPapel(...EQUIPE);
  $d = validar(ESQ_AJUSTE_PRODUTO, Req::$corpo);
  checarReferencias(['produto_id' => $d['produto_id']]);
  criado();
  if (!permitido('ajustar_estoque')) {
    // Sem permissão direta: vira solicitação para o administrador aprovar
    $id = Db::inserir('solicitacoes', ['tipo' => 'ajuste_estoque', 'solicitante_id' => Ctx::$uid, 'dados' => $d, 'motivo' => $d['motivo']]);
    Req::$status = 202;
    return ['pendente' => true, 'solicitacao_id' => $id, 'mensagem' => 'Ajuste enviado para aprovação do administrador.'];
  }
  return executarAjusteProduto($d);
});

// ===================================================================== SOLICITAÇÕES
Rotas::get('/solicitacoes', function () {
  exigirPapel(...EQUIPE);
  $w = ['s.confeitaria_id = @cid'];
  $p = [];
  if (Ctx::$papel !== 'admin') $w[] = 's.solicitante_id = @uid';
  if (Req::q('status')) { $p['s'] = Req::q('status'); $w[] = 's.status = :s'; }
  $rows = Db::todos('SELECT s.*, u.nome AS solicitante_nome, d.nome AS decidido_por_nome FROM solicitacoes s
                       LEFT JOIN usuarios u ON u.id = s.solicitante_id LEFT JOIN usuarios d ON d.id = s.decidido_por
                      WHERE ' . implode(' AND ', $w) . ' ORDER BY s.status = \'pendente\' DESC, s.created_at DESC LIMIT 500', $p);
  // nome do item para exibição
  foreach ($rows as &$r) {
    $dd = $r['dados'] ?? [];
    if (!empty($dd['produto_id'])) $r['item_nome'] = Db::valor('SELECT nome FROM produtos WHERE id = :id AND confeitaria_id = @cid', ['id' => $dd['produto_id']]);
    elseif (!empty($dd['ingrediente_id'])) $r['item_nome'] = Db::valor('SELECT nome FROM ingredientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $dd['ingrediente_id']]);
  }
  return $rows;
});
Rotas::post('/solicitacoes', function () {
  exigirPapel(...EQUIPE);
  $d = validar(['produto_id' => UUIDO, 'ingrediente_id' => UUIDO, 'quantidade' => ['numero', 'positivo' => true], 'motivo' => T(500, 3, 'informe o motivo')], Req::$corpo);
  if (!$d['produto_id'] && !$d['ingrediente_id']) erro(400, 'Dados inválidos. Escolha o produto ou o ingrediente a repor.');
  checarReferencias($d);
  $id = Db::inserir('solicitacoes', ['tipo' => 'reposicao', 'solicitante_id' => Ctx::$uid, 'motivo' => $d['motivo'],
    'dados' => array_filter(['produto_id' => $d['produto_id'], 'ingrediente_id' => $d['ingrediente_id'], 'quantidade' => $d['quantidade']])]);
  criado();
  return ['id' => $id];
});
Rotas::post('/solicitacoes/{id}/decidir', function ($a) {
  exigirPapel('admin');
  $d = validar(['decisao' => ['enum', 'valores' => ['aprovada', 'recusada', 'atendida']], 'observacao' => ['textoOpc', 'max' => 500]], Req::$corpo);
  $s = Db::um('SELECT s.*, u.nome AS solicitante_nome FROM solicitacoes s LEFT JOIN usuarios u ON u.id = s.solicitante_id WHERE s.id = :id AND s.confeitaria_id = @cid FOR UPDATE', ['id' => $a['id']]);
  if (!$s) erro(404, 'Solicitação não encontrada.');
  $permitidas = $s['status'] === 'pendente' ? ['aprovada', 'recusada'] : ($s['status'] === 'aprovada' && $s['tipo'] === 'reposicao' ? ['atendida'] : []);
  if (!in_array($d['decisao'], $permitidas, true)) erro(409, 'Esta solicitação já foi decidida.');
  $res = null;
  if ($s['tipo'] === 'ajuste_estoque' && $d['decisao'] === 'aprovada') $res = executarAjusteProduto($s['dados'], $s['solicitante_nome']);
  Db::exec('UPDATE solicitacoes SET status = :s, decidido_por = @uid, decidido_em = UTC_TIMESTAMP(), observacao_decisao = :o WHERE id = :id',
    ['id' => $s['id'], 's' => $d['decisao'], 'o' => $d['observacao']]);
  auditar('decidir_solicitacao', 'solicitacoes', $s['id'], $d['observacao'], ['tipo' => $s['tipo'], 'decisao' => $d['decisao']]);
  return ['ok' => true, 'resultado' => $res];
});

// ===================================================================== PRECIFICAÇÃO: mão de obra e taxas fixas
Rotas::get('/precificacao/configuracao', function () {
  exigirPapel(...EQUIPE);
  return Db::um('SELECT custo_hora_mao_obra, taxas_fixas_padrao, taxa_plataforma_padrao, taxa_pagamento_padrao, imposto_percentual, meta_margem_contribuicao FROM confeitarias WHERE id = @cid');
});
Rotas::put('/precificacao/configuracao', function () {
  exigirPapel('admin');
  $d = validar(['custo_hora_mao_obra' => ['dinheiro', 'max' => 100000], 'taxas_fixas_padrao' => ['dinheiro', 'max' => 100000]], Req::$corpo);
  $antes = Db::um('SELECT custo_hora_mao_obra, taxas_fixas_padrao FROM confeitarias WHERE id = @cid');
  Db::exec('UPDATE confeitarias SET taxas_fixas_padrao = :t WHERE id = @cid', ['t' => $d['taxas_fixas_padrao']]);
  $n = 0;
  if (d_cmp($antes['custo_hora_mao_obra'], $d['custo_hora_mao_obra']) !== 0) $n = definirCustoMaoObra(num_str($d['custo_hora_mao_obra']));
  auditar('alterar_config_precificacao', 'confeitarias', Ctx::$cid, null, ['antes' => $antes, 'depois' => $d]);
  return ['ok' => true, 'fichas_recalculadas' => $n];
});
