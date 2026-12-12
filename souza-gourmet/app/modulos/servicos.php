<?php
/**
 * Serviços de domínio compartilhados (estoque, custos de receitas, histórico).
 * Aritmética monetária com bcmath (precisão decimal, sem erro de ponto flutuante).
 */
declare(strict_types=1);

function configConfeitaria(): array {
  $c = Db::um('SELECT * FROM confeitarias WHERE id = @cid');
  if (!$c) erro(404, 'Confeitaria não encontrada.');
  return $c;
}

// ===================================================================== ESTOQUE
/** Registra movimento e atualiza saldo. Saídas abaixo de zero exigem confirmação explícita. */
function movimentar(array $m, bool $confirmarNegativo = false): array {
  $ing = Db::um('SELECT id, nome, unidade, quantidade_atual, preco_compra, quantidade_compra FROM ingredientes WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $m['ingrediente_id']]);
  if (!$ing) erro(404, 'Ingrediente não encontrado.');
  $qtd = num_str($m['quantidade']);
  $novo = d_add($ing['quantidade_atual'], $qtd);
  if (d_cmp($novo, 0) < 0 && !$confirmarNegativo) {
    erro(409, "Estoque insuficiente de {$ing['nome']}: disponível " . n($ing['quantidade_atual']) . " {$ing['unidade']}.", [
      'faltas' => [['ingrediente_id' => $ing['id'], 'nome' => $ing['nome'], 'unidade' => $ing['unidade'], 'disponivel' => n($ing['quantidade_atual']), 'necessario' => abs((float)$qtd)]],
      'requerConfirmacao' => true,
    ]);
  }
  $custoUnit = array_key_exists('custo_unitario', $m) && $m['custo_unitario'] !== null ? $m['custo_unitario'] : d_div($ing['preco_compra'], $ing['quantidade_compra']);
  Db::exec('UPDATE ingredientes SET quantidade_atual = :q WHERE id = :id AND confeitaria_id = @cid', ['id' => $ing['id'], 'q' => d_round($novo, 3)]);
  $id = Db::inserir('movimentacoes_estoque', [
    'ingrediente_id' => $ing['id'], 'lote_id' => $m['lote_id'] ?? null, 'tipo' => $m['tipo'], 'quantidade' => d_round($qtd, 3),
    'custo_unitario' => d_round($custoUnit, 6), 'data' => $m['data'] ?? hojeSP(), 'compra_id' => $m['compra_id'] ?? null,
    'producao_id' => $m['producao_id'] ?? null, 'usuario_id' => Ctx::$uid, 'observacoes' => $m['observacoes'] ?? null,
  ]);
  // Saídas consomem lotes por ordem de validade (FEFO: primeiro que vence, primeiro que sai)
  if (d_cmp($qtd, 0) < 0) {
    $abs = ltrim($qtd, '-');
    if (empty($m['lote_id'])) consumirLotesFEFO($ing['id'], $abs);
    else Db::exec('UPDATE lotes_estoque SET quantidade_atual = GREATEST(0, quantidade_atual - :q) WHERE id = :id AND confeitaria_id = @cid', ['id' => $m['lote_id'], 'q' => d_round($abs, 3)]);
  }
  return Db::um('SELECT * FROM movimentacoes_estoque WHERE id = :id', ['id' => $id]);
}

function consumirLotesFEFO(string $ingredienteId, string $qtd): void {
  $lotes = Db::todos(
    'SELECT id, quantidade_atual FROM lotes_estoque WHERE ingrediente_id = :i AND confeitaria_id = @cid AND quantidade_atual > 0
      ORDER BY data_validade IS NULL, data_validade, created_at FOR UPDATE', ['i' => $ingredienteId]);
  $resta = $qtd;
  foreach ($lotes as $l) {
    if (d_cmp($resta, 0) <= 0) break;
    $tira = d_cmp($resta, $l['quantidade_atual']) < 0 ? $resta : num_str($l['quantidade_atual']);
    Db::exec('UPDATE lotes_estoque SET quantidade_atual = quantidade_atual - :q WHERE id = :id', ['id' => $l['id'], 'q' => d_round($tira, 3)]);
    $resta = d_sub($resta, $tira);
  }
}

/** Entrada com criação de lote (rastreabilidade: lote, validade, fornecedor). */
function entradaComLote(array $e): string {
  $q = num_str($e['quantidade']);
  if (d_cmp($q, 0) <= 0) erro(400, 'A quantidade de entrada deve ser maior que zero.');
  $loteId = Db::inserir('lotes_estoque', [
    'ingrediente_id' => $e['ingrediente_id'], 'lote' => $e['lote'] ?? null, 'fornecedor_id' => $e['fornecedor_id'] ?? null,
    'quantidade_inicial' => d_round($q, 3), 'quantidade_atual' => d_round($q, 3), 'data_compra' => $e['data'] ?? hojeSP(),
    'data_validade' => $e['data_validade'] ?? null, 'compra_id' => $e['compra_id'] ?? null,
  ]);
  $custoUnit = isset($e['custo_total']) && $e['custo_total'] !== null ? d_div($e['custo_total'], $q) : null;
  movimentar([
    'ingrediente_id' => $e['ingrediente_id'], 'tipo' => 'entrada', 'quantidade' => $q, 'data' => $e['data'] ?? null, 'lote_id' => $loteId,
    'compra_id' => $e['compra_id'] ?? null, 'observacoes' => $e['observacoes'] ?? null, 'custo_unitario' => $custoUnit,
  ]);
  // Validade e lote do ingrediente passam a refletir o lote que vence primeiro
  Db::exec(
    'UPDATE ingredientes i SET
       data_validade = (SELECT min(l.data_validade) FROM lotes_estoque l WHERE l.ingrediente_id = i.id AND l.quantidade_atual > 0),
       lote = COALESCE(:lote, i.lote), data_compra = COALESCE(:dc, i.data_compra)
     WHERE i.id = :id AND i.confeitaria_id = @cid',
    ['id' => $e['ingrediente_id'], 'lote' => $e['lote'] ?? null, 'dc' => $e['data'] ?? null]);
  return $loteId;
}

// ===================================================================== RECEITAS / FICHAS TÉCNICAS
/** Calcula os custos de uma ficha técnica a partir do banco. */
function calcularReceita(string $receitaId): array {
  $r = Db::um('SELECT * FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $receitaId]);
  if (!$r) erro(404, 'Ficha técnica não encontrada.');
  $itens = Db::todos(
    'SELECT ir.id, ir.ingrediente_id, ir.quantidade, ir.por_unidade, i.nome, i.tipo, i.unidade, i.preco_compra, i.quantidade_compra
       FROM itens_receita ir JOIN ingredientes i ON i.id = ir.ingrediente_id
      WHERE ir.receita_id = :r AND ir.confeitaria_id = @cid ORDER BY ir.ordem, i.nome', ['r' => $receitaId]);
  $custos = Db::todos('SELECT * FROM custos_receita WHERE receita_id = :r AND confeitaria_id = @cid ORDER BY descricao', ['r' => $receitaId]);
  $rend = num_str($r['rendimento']);
  $ingr = '0'; $emb = '0'; $outros = '0';
  $detalhes = [];
  foreach ($itens as $it) {
    $qLote = $it['por_unidade'] ? d_mul($it['quantidade'], $rend) : num_str($it['quantidade']);
    // custo = quantidade utilizada × (preço de compra ÷ quantidade comprada)
    $custo = d_div(d_mul($qLote, $it['preco_compra']), $it['quantidade_compra']);
    if ($it['tipo'] === 'ingrediente') $ingr = d_add($ingr, $custo);
    elseif ($it['tipo'] === 'embalagem' || $it['tipo'] === 'etiqueta') $emb = d_add($emb, $custo);
    else $outros = d_add($outros, $custo);
    $detalhes[] = [
      'id' => $it['id'], 'ingrediente_id' => $it['ingrediente_id'], 'nome' => $it['nome'], 'tipo' => $it['tipo'], 'unidade' => $it['unidade'],
      'quantidade' => n($it['quantidade']), 'por_unidade' => $it['por_unidade'], 'quantidade_lote' => (float)$qLote,
      'preco_compra' => n($it['preco_compra']), 'quantidade_compra' => n($it['quantidade_compra']), 'custo' => f($custo, 4),
    ];
  }
  foreach ($custos as $c) $outros = d_add($outros, $c['por_unidade'] ? d_mul($c['valor'], $rend) : $c['valor']);
  // Mão de obra: tempo de preparo (min) × custo da hora configurado (0 = não considerado)
  $hora = num_str(Db::valor('SELECT custo_hora_mao_obra FROM confeitarias WHERE id = @cid') ?? 0);
  $maoObra = $r['tempo_preparo_min'] ? d_mul(d_div($r['tempo_preparo_min'], 60), $hora) : '0';
  $total = d_add(d_add(d_add($ingr, $emb), $outros), $maoObra);
  $rendEfetivo = d_mul($rend, d_sub(1, $r['perda_percentual']));
  return [
    'receita' => $r, 'itens' => $detalhes, 'custos' => $custos,
    'custo_ingredientes' => d_round($ingr, 4), 'custo_embalagens' => d_round($emb, 4), 'custo_outros' => d_round($outros, 4),
    'custo_mao_obra' => d_round($maoObra, 4), 'custo_hora_mao_obra' => (float)$hora,
    'custo_total' => d_round($total, 4), 'rendimento_efetivo' => d_round($rendEfetivo, 3),
    'custo_unitario' => d_round(d_div($total, $rendEfetivo), 4),
    'custo_ingredientes_unitario' => d_round(d_div($ingr, $rendEfetivo), 4),
  ];
}

function resumoItens(array $itens): array {
  return array_map(fn($i) => ['nome' => $i['nome'], 'quantidade' => $i['quantidade'], 'unidade' => $i['unidade'], 'por_unidade' => $i['por_unidade'], 'custo' => $i['custo']], $itens);
}

function snapshotItens(string $receitaId): array {
  $c = calcularReceita($receitaId);
  return ['itens' => resumoItens($c['itens']), 'custo_total' => (float)$c['custo_total'], 'custo_unitario' => (float)$c['custo_unitario']];
}

/**
 * Recalcula e persiste os custos da ficha, registra histórico se houve mudança
 * e propaga o novo custo para os produtos vinculados.
 */
function recalcularReceita(string $receitaId, string $motivo, ?array $anterior = null): array {
  $c = calcularReceita($receitaId);
  Db::exec(
    'UPDATE receitas SET custo_ingredientes = :a, custo_embalagens = :b, custo_outros = :c, custo_mao_obra = :m, custo_total = :t, custo_unitario = :u, updated_at = UTC_TIMESTAMP()
      WHERE id = :id AND confeitaria_id = @cid',
    ['id' => $receitaId, 'a' => $c['custo_ingredientes'], 'b' => $c['custo_embalagens'], 'c' => $c['custo_outros'], 'm' => $c['custo_mao_obra'], 't' => $c['custo_total'], 'u' => $c['custo_unitario']]);
  $novos = resumoItens($c['itens']);
  $grava = function (?array $ant) use ($receitaId, $motivo, $novos, $c) {
    Db::inserir('historico_receitas', [
      'receita_id' => $receitaId, 'motivo' => $motivo,
      'itens_anteriores' => $ant ? json_encode($ant['itens'], JSON_UNESCAPED_UNICODE) : null, 'itens_novos' => json_encode($novos, JSON_UNESCAPED_UNICODE),
      'custo_anterior' => $ant['custo_total'] ?? null, 'custo_novo' => $c['custo_total'],
      'custo_unitario_anterior' => $ant['custo_unitario'] ?? null, 'custo_unitario_novo' => $c['custo_unitario'], 'usuario_id' => Ctx::$uid,
    ]);
  };
  if ($anterior) {
    $mudouCusto = d_cmp($anterior['custo_total'], $c['custo_total']) !== 0 || d_cmp($anterior['custo_unitario'], $c['custo_unitario']) !== 0;
    $mudouItens = json_encode($anterior['itens']) !== json_encode($novos);
    if ($mudouCusto || $mudouItens) $grava($anterior);
  } else {
    $grava(null);
  }
  sincronizarProdutos($receitaId, $c['custo_unitario']);
  return $c;
}

/** Custo do produto = custo unitário da ficha × quantidade por embalagem. */
function sincronizarProdutos(string $receitaId, ?string $custoUnit = null): void {
  $cu = $custoUnit ?? num_str(Db::valor('SELECT custo_unitario FROM receitas WHERE id = :id AND confeitaria_id = @cid', ['id' => $receitaId]));
  Db::exec('UPDATE produtos SET custo_unitario = ROUND(:cu * quantidade_embalagem, 4) WHERE receita_id = :r AND confeitaria_id = @cid', ['r' => $receitaId, 'cu' => $cu]);
}

/** Quando o preço de um ingrediente muda, todas as fichas que o utilizam são recalculadas. */
function recalcularPorIngrediente(string $ingredienteId, ?array $snapshotsAntes = null): void {
  foreach (Db::todos('SELECT DISTINCT receita_id FROM itens_receita WHERE ingrediente_id = :i AND confeitaria_id = @cid', ['i' => $ingredienteId]) as $r) {
    recalcularReceita($r['receita_id'], 'Atualização de preço de ingrediente', $snapshotsAntes[$r['receita_id']] ?? null);
  }
}

function snapshotsPorIngrediente(string $ingredienteId): array {
  $m = [];
  foreach (Db::todos('SELECT DISTINCT receita_id FROM itens_receita WHERE ingrediente_id = :i AND confeitaria_id = @cid', ['i' => $ingredienteId]) as $r) {
    $m[$r['receita_id']] = snapshotItens($r['receita_id']);
  }
  return $m;
}

/** Altera o custo da hora de mão de obra e recalcula todas as fichas (com histórico de custo). */
function definirCustoMaoObra(string $valor): int {
  $ids = array_column(Db::todos('SELECT id FROM receitas WHERE confeitaria_id = @cid'), 'id');
  $antes = [];
  foreach ($ids as $id) $antes[$id] = snapshotItens($id);
  Db::exec('UPDATE confeitarias SET custo_hora_mao_obra = :v WHERE id = @cid', ['v' => $valor]);
  foreach ($ids as $id) recalcularReceita($id, 'Alteração do custo da mão de obra', $antes[$id]);
  return count($ids);
}
