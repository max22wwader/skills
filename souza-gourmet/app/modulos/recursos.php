<?php
/** Cadastros com CRUD padrão (validação + permissões + automações via ganchos). */
declare(strict_types=1);

registrarRecurso('/categorias', [
  'tabela' => 'categorias',
  'esquema' => [
    'nome' => T(80, 1, 'obrigatório'),
    'tipo' => ['enum', 'valores' => ['produto', 'ingrediente', 'despesa', 'receita']],
    'grupo' => ['enum', 'valores' => ['fixo', 'estoque', 'investimento', 'imposto', 'deducao', 'venda', 'outra', '-'], 'padrao' => '-'],
    'ordem' => ['inteiro', 'padrao' => 0],
  ],
  'ler' => TODOS, 'escrever' => ['admin'], 'ordem' => 't.tipo, t.ordem, t.nome', 'filtros' => ['tipo'], 'busca' => ['nome'],
]);

registrarRecurso('/unidades', [
  'tabela' => 'unidades',
  'esquema' => [
    'sigla' => T(10), 'nome' => T(40),
    'base' => ['enum', 'valores' => ['g', 'ml', 'un']],
    'fator' => ['numero', 'positivo' => true, 'msg' => 'deve ser maior que zero'],
  ],
  'ler' => TODOS, 'escrever' => ['admin'], 'ordem' => 't.base, t.fator',
]);

registrarRecurso('/fornecedores', [
  'tabela' => 'fornecedores',
  'esquema' => [
    'nome' => T(120, 1, 'obrigatório'), 'empresa' => TO(255), 'contato' => TO(255), 'telefone' => TO(60),
    'email' => ['emailOpc'], 'endereco' => TO(), 'produtos_fornecidos' => TO(), 'observacoes' => TO(),
  ],
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'], 'ordem' => 't.nome', 'busca' => ['nome', 'empresa', 'produtos_fornecidos'],
]);

registrarRecurso('/clientes', [
  'tabela' => 'clientes',
  'esquema' => [
    'nome' => T(120, 1, 'obrigatório'), 'telefone' => TO(60), 'instagram' => TO(80), 'regiao' => TO(120),
    'preferencias' => TO(), 'observacoes' => TO(), 'consentimento_contato' => ['bool', 'padrao' => false],
  ],
  'select' => "SELECT t.*,
       (SELECT count(*) FROM pedidos p WHERE p.cliente_id = t.id AND p.status = 'entregue') AS pedidos,
       (SELECT COALESCE(sum(p.total),0) FROM pedidos p WHERE p.cliente_id = t.id AND p.status = 'entregue') AS total_comprado,
       (SELECT max(p.data) FROM pedidos p WHERE p.cliente_id = t.id AND p.status = 'entregue') AS ultima_compra,
       (SELECT min(p.data) FROM pedidos p WHERE p.cliente_id = t.id AND p.status = 'entregue') AS primeira_compra
     FROM clientes t",
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'], 'ordem' => 't.nome', 'busca' => ['nome', 'telefone', 'regiao'],
]);

// ----------------------------------------------------------------- despesas
const PAG_ADMIN = 'Apenas o administrador responsável pode registrar pagamentos ou cancelar contas.';
function proximoMes(string $d): string {
  [$a, $m, $dia] = array_map('intval', explode('-', $d));
  $m++; if ($m > 12) { $m = 1; $a++; }
  $ultimo = (int)(new DateTime(sprintf('%04d-%02d-01', $a, $m)))->format('t');
  return sprintf('%04d-%02d-%02d', $a, $m, min($dia, $ultimo));
}

registrarRecurso('/despesas', [
  'tabela' => 'despesas',
  'esquema' => [
    'descricao' => T(200, 1, 'obrigatório'), 'categoria' => T(80, 1, 'obrigatório'), 'valor' => DIN,
    'data_vencimento' => DATA, 'data_pagamento' => DATAO,
    'status' => ['enum', 'valores' => ['pendente', 'pago', 'atrasado', 'cancelado'], 'padrao' => 'pendente'],
    'forma_pagamento' => TO(60), 'fornecedor_id' => UUIDO, 'comprovante_url' => URLO(),
    'recorrencia' => ['enum', 'valores' => ['nenhuma', 'semanal', 'mensal', 'anual'], 'padrao' => 'nenhuma'],
    'orcamento_item_id' => UUIDO, 'observacoes' => TO(),
  ],
  'select' => "SELECT t.*, f.nome AS fornecedor_nome, o.descricao AS orcamento_descricao, c.grupo
     FROM despesas t LEFT JOIN fornecedores f ON f.id = t.fornecedor_id
     LEFT JOIN orcamento_itens o ON o.id = t.orcamento_item_id
     LEFT JOIN categorias c ON c.confeitaria_id = t.confeitaria_id AND c.tipo = 'despesa' AND c.nome = t.categoria",
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'],
  'ordem' => 't.data_vencimento DESC, t.created_at DESC', 'busca' => ['descricao', 'categoria'], 'filtros' => ['status', 'categoria'],
  'antesSalvar' => function (array &$d, ?string $id) {
    $hoje = hojeSP();
    if (($d['status'] ?? null) === 'pago' && empty($d['data_pagamento'])) $d['data_pagamento'] = $hoje;
    if (!empty($d['data_pagamento']) && (!isset($d['status']) || $d['status'] === 'pendente' || $d['status'] === 'atrasado')) $d['status'] = 'pago';
    if (($d['status'] ?? null) === 'pendente' && !empty($d['data_vencimento']) && $d['data_vencimento'] < $hoje) $d['status'] = 'atrasado';
    if (isset($d['status']) && $d['status'] !== 'pago') $d['data_pagamento'] = null;
    if (Ctx::$papel !== 'admin') {
      if (in_array($d['status'] ?? null, ['pago', 'cancelado'], true) || !empty($d['data_pagamento'])) erro(403, PAG_ADMIN);
      if ($id) {
        $a = Db::valor('SELECT status FROM despesas WHERE id = :id AND confeitaria_id = @cid', ['id' => $id]);
        if ($a === 'pago' || $a === 'cancelado') erro(403, PAG_ADMIN);
      }
    }
  },
  'depoisSalvar' => function (array $row, ?array $anterior) {
    // Recorrência: ao pagar uma despesa recorrente, a próxima ocorrência é criada automaticamente.
    $virouPaga = $row['status'] === 'pago' && (!$anterior || $anterior['status'] !== 'pago');
    if ($virouPaga && $row['recorrencia'] !== 'nenhuma') {
      if (!Db::valor('SELECT 1 FROM despesas WHERE recorrencia_origem_id = :id AND confeitaria_id = @cid', ['id' => $row['id']])) {
        $venc = $row['data_vencimento'];
        $prox = match ($row['recorrencia']) {
          'semanal' => addDias($venc, 7),
          'anual' => ((int)substr($venc, 0, 4) + 1) . substr($venc, 4),
          default => proximoMes($venc),
        };
        Db::inserir('despesas', [
          'descricao' => $row['descricao'], 'categoria' => $row['categoria'], 'valor' => $row['valor'], 'data_vencimento' => $prox, 'status' => 'pendente',
          'forma_pagamento' => $row['forma_pagamento'], 'fornecedor_id' => $row['fornecedor_id'], 'recorrencia' => $row['recorrencia'],
          'recorrencia_origem_id' => $row['id'], 'observacoes' => $row['observacoes'],
        ]);
      }
    }
  },
  'antesExcluir' => function (string $id) {
    if (Ctx::$papel !== 'admin') erro(403, PAG_ADMIN);
    if (Db::valor("SELECT 1 FROM compras WHERE despesa_id = :id AND status = 'realizada' AND confeitaria_id = @cid", ['id' => $id])) {
      erro(409, 'Esta despesa foi gerada por uma compra. Cancele a compra no módulo de Compras.');
    }
  },
]);

registrarRecurso('/entradas', [
  'tabela' => 'entradas',
  'esquema' => [
    'descricao' => T(200, 1, 'obrigatório'), 'categoria' => T(80, 1, 'obrigatório'), 'valor' => DIN, 'data' => DATA,
    'status' => ['enum', 'valores' => ['recebido', 'a_receber', 'cancelado'], 'padrao' => 'recebido'],
    'forma_pagamento' => TO(60), 'canal' => TO(40), 'pedido_id' => UUIDO, 'observacoes' => TO(),
  ],
  'select' => 'SELECT t.*, p.numero AS pedido_numero FROM entradas t LEFT JOIN pedidos p ON p.id = t.pedido_id',
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'],
  'ordem' => 't.data DESC, t.created_at DESC', 'busca' => ['descricao', 'categoria'], 'filtros' => ['status', 'categoria'],
  'antesSalvar' => function (array &$d, ?string $id) {
    if ($id && Db::valor('SELECT automatica FROM entradas WHERE id = :id AND confeitaria_id = @cid', ['id' => $id])) {
      erro(409, 'Entradas geradas por pedidos são atualizadas pelo próprio pedido (status e pagamento).');
    }
  },
  'antesExcluir' => function (string $id) {
    if (Db::valor('SELECT automatica FROM entradas WHERE id = :id AND confeitaria_id = @cid', ['id' => $id])) {
      erro(409, 'Entradas geradas por pedidos não podem ser excluídas: cancele o pedido.');
    }
  },
]);

registrarRecurso('/orcamento', [
  'tabela' => 'orcamento_itens',
  'esquema' => ['descricao' => T(120), 'valor_planejado' => DIN, 'ordem' => ['inteiro', 'padrao' => 0]],
  'select' => "SELECT t.*,
       COALESCE((SELECT sum(d.valor) FROM despesas d WHERE d.orcamento_item_id = t.id AND d.status = 'pago'),0) AS valor_pago,
       COALESCE((SELECT sum(d.valor) FROM despesas d WHERE d.orcamento_item_id = t.id AND d.status IN ('pendente','atrasado')),0) AS valor_comprometido
     FROM orcamento_itens t",
  'ler' => TODOS, 'escrever' => ['admin'], 'ordem' => 't.ordem, t.descricao',
]);

const TIPOS_CAMPANHA = ['inauguracao', 'combo', 'sazonal', 'data_comemorativa', 'recompra', 'fidelizacao', 'promocao'];
registrarRecurso('/campanhas', [
  'tabela' => 'campanhas',
  'esquema' => [
    'nome' => T(120), 'tipo' => ['enum', 'valores' => TIPOS_CAMPANHA],
    'descricao' => TO(), 'data_inicio' => DATAO, 'data_fim' => DATAO, 'produto_id' => UUIDO,
    'desconto_percentual' => PERC + ['padrao' => 0], 'investimento' => DIN + ['padrao' => 0],
    'status' => ['enum', 'valores' => ['planejada', 'ativa', 'encerrada', 'cancelada'], 'padrao' => 'planejada'],
  ],
  'select' => "SELECT t.*, pr.nome AS produto_nome, pr.preco_venda AS produto_preco, pr.custo_unitario AS produto_custo,
       (SELECT count(*) FROM pedidos p WHERE p.campanha_id = t.id AND p.status='entregue') AS pedidos,
       (SELECT COALESCE(sum(p.total),0) FROM pedidos p WHERE p.campanha_id = t.id AND p.status='entregue') AS faturamento,
       (SELECT COALESCE(sum(p.total - p.custo_produtos - p.valor_taxas),0) FROM pedidos p WHERE p.campanha_id = t.id AND p.status='entregue') AS margem
     FROM campanhas t LEFT JOIN produtos pr ON pr.id = t.produto_id",
  'ler' => TODOS, 'escrever' => EQUIPE, 'ordem' => 't.data_inicio IS NULL, t.data_inicio DESC, t.nome', 'filtros' => ['status', 'tipo'], 'busca' => ['nome'],
]);

registrarRecurso('/publicacoes', [
  'tabela' => 'publicacoes',
  'esquema' => [
    'tema' => T(200), 'data' => DATA, 'plataforma' => T(40) + ['padrao' => 'instagram'],
    'formato' => ['enum', 'valores' => ['post', 'story', 'reel', 'foto_produto', 'promocao', 'bastidores', 'depoimento']],
    'legenda' => TO(), 'imagem_url' => TO(500),
    'status' => ['enum', 'valores' => ['ideia', 'em_producao', 'agendado', 'publicado'], 'padrao' => 'ideia'],
    'objetivo' => TO(255), 'campanha_id' => UUIDO,
  ],
  'select' => 'SELECT t.*, c.nome AS campanha_nome FROM publicacoes t LEFT JOIN campanhas c ON c.id = t.campanha_id',
  'ler' => TODOS, 'escrever' => EQUIPE, 'ordem' => 't.data, t.created_at', 'filtros' => ['status', 'formato', 'plataforma'], 'busca' => ['tema', 'legenda'],
]);

registrarRecurso('/metas', [
  'tabela' => 'metas',
  'esquema' => [
    'titulo' => T(160),
    'tipo' => ['enum', 'valores' => ['faturamento', 'pedidos', 'quantidade_produto', 'ticket_medio', 'clientes_recorrentes', 'clientes_novos', 'desperdicio', 'margem', 'manual']],
    'produto_id' => UUIDO, 'valor_alvo' => DIN, 'valor_manual' => ['dinheiroOpc'],
    'data_inicio' => DATA, 'data_fim' => DATA, 'observacoes' => TO(),
  ],
  'ler' => TODOS, 'escrever' => ['admin'], 'ordem' => 't.data_fim DESC, t.titulo',
  'antesSalvar' => function (array &$d, ?string $id) {
    if (($d['tipo'] ?? null) === 'quantidade_produto' && empty($d['produto_id'])) erro(400, 'Selecione o produto da meta.');
    if (!empty($d['data_inicio']) && !empty($d['data_fim']) && $d['data_fim'] < $d['data_inicio']) erro(400, 'A data final deve ser posterior à inicial.');
  },
]);

registrarRecurso('/seguranca', [
  'tabela' => 'registros_seguranca',
  'esquema' => [
    'tipo' => ['enum', 'valores' => ['higienizacao', 'validade', 'temperatura', 'producao']], 'data' => DATA, 'responsavel' => TO(120),
    'itens' => ['lista', 'padrao' => [], 'item' => ['item' => T(500, 0), 'ok' => ['bool']]],
    'temperatura' => ['numeroOpc'], 'observacoes' => TO(),
  ],
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'], 'ordem' => 't.data DESC, t.created_at DESC', 'filtros' => ['tipo'],
  'antesSalvar' => function (array &$d) { if (isset($d['itens'])) $d['itens'] = json_encode($d['itens'], JSON_UNESCAPED_UNICODE); },
]);

registrarRecurso('/historico-precos', [
  'tabela' => 'historico_precos',
  'esquema' => [
    'ingrediente_id' => UUIDR('selecione o ingrediente'), 'fornecedor_id' => UUIDO,
    'preco' => DIN, 'quantidade' => ['numero', 'positivo' => true, 'msg' => 'deve ser maior que zero'],
    'data' => DATA, 'observacoes' => TO(),
  ],
  'select' => 'SELECT t.*, i.nome AS ingrediente_nome, i.unidade, f.nome AS fornecedor_nome FROM historico_precos t
     JOIN ingredientes i ON i.id = t.ingrediente_id LEFT JOIN fornecedores f ON f.id = t.fornecedor_id',
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'ordem' => 't.data DESC', 'filtros' => ['ingrediente_id', 'fornecedor_id'],
]);

// ----------------------------------------------------------------- ingredientes (com automações)
$GLOBALS['snapshotsPendentes'] = [];
registrarRecurso('/ingredientes', [
  'tabela' => 'ingredientes',
  'esquema' => [
    'nome' => T(120, 1, 'obrigatório'),
    'tipo' => ['enum', 'valores' => ['ingrediente', 'embalagem', 'etiqueta', 'material'], 'padrao' => 'ingrediente'],
    'categoria' => TO(120),
    'unidade' => ['enum', 'valores' => ['g', 'ml', 'un']],
    'quantidade_atual' => ['numero', 'min' => 0, 'padrao' => 0],
    'quantidade_minima' => ['numero', 'min' => 0, 'padrao' => 0],
    'preco_compra' => DIN,
    'quantidade_compra' => ['numero', 'positivo' => true, 'msg' => 'a quantidade comprada deve ser maior que zero'],
    'fornecedor_id' => UUIDO, 'data_compra' => DATAO, 'data_validade' => DATAO,
    'lote' => TO(120), 'local_armazenamento' => TO(255), 'alergenicos' => TO(255),
    'ativo' => ['bool', 'padrao' => true],
    'marca' => ['textoOpc', 'max' => 120, 'opcional' => true],
  ],
  'somenteCriacao' => ['quantidade_atual'],
  'select' => 'SELECT t.*, f.nome AS fornecedor_nome, ROUND(t.preco_compra / t.quantidade_compra, 6) AS custo_por_unidade,
       (SELECT count(*) FROM itens_receita ir WHERE ir.ingrediente_id = t.id) AS usado_em
     FROM ingredientes t LEFT JOIN fornecedores f ON f.id = t.fornecedor_id',
  'ler' => EQUIPE, 'escrever' => EQUIPE, 'excluir' => ['admin'], 'ordem' => 't.tipo, t.nome', 'busca' => ['nome', 'categoria'], 'filtros' => ['tipo'],
  'antesSalvar' => function (array &$d, ?string $id) {
    if ($id && (array_key_exists('preco_compra', $d) || array_key_exists('quantidade_compra', $d))) {
      $GLOBALS['snapshotsPendentes'][$id] = snapshotsPorIngrediente($id);
    }
  },
  'depoisSalvar' => function (array $row, ?array $anterior) {
    if (!$anterior) {
      $qtd = num_str($row['quantidade_atual']);
      if (d_cmp($qtd, 0) > 0) {
        Db::exec('UPDATE ingredientes SET quantidade_atual = 0 WHERE id = :id', ['id' => $row['id']]);
        entradaComLote([
          'ingrediente_id' => $row['id'], 'quantidade' => $qtd, 'lote' => $row['lote'], 'data_validade' => $row['data_validade'],
          'fornecedor_id' => $row['fornecedor_id'], 'data' => $row['data_compra'], 'observacoes' => 'Estoque inicial do cadastro',
          'custo_total' => d_round(d_mul(d_div($row['preco_compra'], $row['quantidade_compra']), $qtd), 4),
        ]);
      }
      Db::inserir('historico_precos', [
        'ingrediente_id' => $row['id'], 'fornecedor_id' => $row['fornecedor_id'], 'preco' => num_str($row['preco_compra']),
        'quantidade' => num_str($row['quantidade_compra']), 'data' => $row['data_compra'] ?? hojeSP(), 'origem' => 'cadastro',
      ]);
      return;
    }
    $mudou = d_cmp($row['preco_compra'], $anterior['preco_compra']) !== 0 || d_cmp($row['quantidade_compra'], $anterior['quantidade_compra']) !== 0;
    if ($mudou) {
      Db::inserir('historico_precos', [
        'ingrediente_id' => $row['id'], 'fornecedor_id' => $row['fornecedor_id'], 'preco' => num_str($row['preco_compra']),
        'quantidade' => num_str($row['quantidade_compra']), 'data' => hojeSP(), 'origem' => 'cadastro',
      ]);
      recalcularPorIngrediente($row['id'], $GLOBALS['snapshotsPendentes'][$row['id']] ?? null);
    }
    unset($GLOBALS['snapshotsPendentes'][$row['id']]);
  },
  'antesExcluir' => function (string $id) {
    $u = Db::todos('SELECT r.nome FROM itens_receita ir JOIN receitas r ON r.id = ir.receita_id WHERE ir.ingrediente_id = :i AND ir.confeitaria_id = @cid LIMIT 3', ['i' => $id]);
    if ($u) erro(409, 'Este item é usado nas fichas técnicas: ' . implode(', ', array_column($u, 'nome')) . '. Remova-o das fichas ou marque-o como inativo.');
  },
]);

// ----------------------------------------------------------------- produtos
registrarRecurso('/produtos', [
  'tabela' => 'produtos',
  'esquema' => [
    'nome' => T(120, 1, 'obrigatório'),
    'codigo' => TO(40), 'categoria_id' => UUIDO, 'descricao' => TO(), 'foto_url' => URLO(),
    'peso' => TO(60), 'tamanho' => TO(60),
    'quantidade_embalagem' => ['inteiro', 'positivo' => true, 'padrao' => 1],
    'receita_id' => UUIDO,
    'custo_unitario' => ['dinheiroOpc', 'opcional' => true],
    'preco_venda' => DIN + ['padrao' => 0],
    'preco_promocional' => ['dinheiroOpc'],
    'tempo_producao_min' => ['inteiroOpc', 'min' => 0],
    'validade_descricao' => TO(), 'conservacao' => TO(), 'disponibilidade' => TO(), 'opcoes_personalizacao' => TO(),
    'status' => ['enum', 'valores' => ['ativo', 'inativo', 'em_desenvolvimento', 'esgotado'], 'padrao' => 'em_desenvolvimento'],
    'destaque' => ['bool', 'padrao' => false],
    'ordem' => ['inteiro', 'padrao' => 0],
    'estoque_minimo' => ['numero', 'min' => 0, 'padrao' => 0, 'opcional' => true],
    'ingredientes_texto' => ['textoOpc', 'max' => 2000, 'opcional' => true],
  ],
  'select' => "SELECT t.*, c.nome AS categoria_nome, r.nome AS receita_nome, r.custo_unitario AS receita_custo_unitario,
       (SELECT COALESCE(sum(ip.quantidade),0) FROM itens_pedido ip JOIN pedidos p ON p.id = ip.pedido_id
         WHERE ip.produto_id = t.id AND p.status = 'entregue') AS quantidade_vendida
     FROM produtos t LEFT JOIN categorias c ON c.id = t.categoria_id LEFT JOIN receitas r ON r.id = t.receita_id",
  'ler' => TODOS, 'escrever' => EQUIPE, 'excluir' => ['admin'], 'ordem' => 'c.ordem IS NULL, c.ordem, t.ordem, t.nome',
  'busca' => ['nome', 'codigo'], 'filtros' => ['status', 'categoria_id'],
  'antesSalvar' => function (array &$d) {
    // Com ficha técnica vinculada, o custo vem da ficha (não é digitado).
    if (!empty($d['receita_id'])) unset($d['custo_unitario']);
    elseif (array_key_exists('custo_unitario', $d) && $d['custo_unitario'] === null) unset($d['custo_unitario']); // vazio = mantém o atual
  },
  'depoisSalvar' => function (array $row) {
    if ($row['receita_id']) {
      Db::exec('UPDATE produtos p JOIN receitas r ON r.id = p.receita_id SET p.custo_unitario = ROUND(r.custo_unitario * p.quantidade_embalagem, 4)
                 WHERE p.id = :id AND p.confeitaria_id = @cid', ['id' => $row['id']]);
      Db::exec('UPDATE receitas SET produto_id = :p WHERE id = :r AND produto_id IS NULL AND confeitaria_id = @cid', ['r' => $row['receita_id'], 'p' => $row['id']]);
    }
  },
]);
