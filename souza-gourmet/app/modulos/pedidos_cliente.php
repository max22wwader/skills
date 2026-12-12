<?php
/** Funções de pedido/cliente usadas pela área do cliente (extraídas dos módulos de gestão removidos). */
declare(strict_types=1);

function brl(float $v): string { return number_format($v, 2, ',', ''); }

/** Formata quantidade como o JavaScript faria (sem zeros desnecessários). */
function qtd(mixed $v): string { $f = n($v); return $f == floor($f) && abs($f) < 1e15 ? (string)(int)$f : rtrim(rtrim(sprintf('%.6F', $f), '0'), '.'); }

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

function tzLocal(): DateTimeZone { static $tz; return $tz ??= new DateTimeZone('America/Sao_Paulo'); }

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
