<?php
/** Dados iniciais de uma nova confeitaria. Valores ilustrativos são marcados como exemplo. */
declare(strict_types=1);

function semearConfeitaria(): void {
  $cats = [
    ['Brigadeiros gourmet', 'produto', '-'], ['Brownies', 'produto', '-'], ['Bolos no pote', 'produto', '-'], ['Mini bolos', 'produto', '-'],
    ['Laticínios', 'ingrediente', '-'], ['Chocolates e cacau', 'ingrediente', '-'], ['Confeitos', 'ingrediente', '-'], ['Farinhas e açúcares', 'ingrediente', '-'], ['Embalagens', 'ingrediente', '-'],
    ['Ingredientes', 'despesa', 'estoque'], ['Embalagens', 'despesa', 'estoque'], ['Utensílios', 'despesa', 'investimento'], ['Equipamentos', 'despesa', 'investimento'],
    ['Energia', 'despesa', 'fixo'], ['Gás', 'despesa', 'fixo'], ['Água', 'despesa', 'fixo'], ['Internet', 'despesa', 'fixo'], ['Marketing', 'despesa', 'fixo'],
    ['Taxas de plataformas', 'despesa', 'fixo'], ['Transporte', 'despesa', 'fixo'], ['Manutenção', 'despesa', 'fixo'], ['Higiene e limpeza', 'despesa', 'fixo'],
    ['Impostos', 'despesa', 'imposto'], ['Reembolsos a clientes', 'despesa', 'deducao'], ['Outras despesas', 'despesa', 'fixo'],
    ['Venda de produtos', 'receita', 'venda'], ['Venda de combos', 'receita', 'venda'], ['Taxas de entrega', 'receita', 'venda'],
    ['Reembolsos recebidos', 'receita', 'outra'], ['Aporte do responsável', 'receita', 'outra'], ['Outras entradas', 'receita', 'outra'],
  ];
  $catIds = [];
  foreach ($cats as $ordem => [$nome, $tipo, $grupo]) {
    $id = Db::inserir('categorias', ['nome' => $nome, 'tipo' => $tipo, 'grupo' => $grupo, 'ordem' => $ordem]);
    if ($tipo === 'produto') $catIds[$nome] = $id;
  }
  $unidades = [['g', 'Grama', 'g', 1], ['kg', 'Quilograma', 'g', 1000], ['ml', 'Mililitro', 'ml', 1], ['l', 'Litro', 'ml', 1000],
    ['un', 'Unidade', 'un', 1], ['dz', 'Dúzia', 'un', 12], ['cx', 'Caixa (definir)', 'un', 1]];
  foreach ($unidades as [$s, $n, $b, $f]) Db::inserir('unidades', ['sigla' => $s, 'nome' => $n, 'base' => $b, 'fator' => $f]);

  // Orçamento inicial ilustrativo — R$ 800,00 (editável)
  $orc = [['Ingredientes para testes', 250], ['Embalagens', 100], ['Utensílios e formas', 130], ['Higiene e armazenamento', 70],
    ['Identidade visual e divulgação', 50], ['Reserva de capital de giro', 200]];
  foreach ($orc as $ordem => [$d, $v]) Db::inserir('orcamento_itens', ['descricao' => $d, 'valor_planejado' => $v, 'ordem' => $ordem]);

  // Produtos iniciais (sem preço: definidos pela precificação)
  $produtos = [
    ['Brigadeiro tradicional', 'BRG-001', 'Brigadeiros gourmet', 'Brigadeiro cremoso de chocolate, enrolado no granulado.'],
    ['Brigadeiro de leite em pó', 'BRG-002', 'Brigadeiros gourmet', 'Brigadeiro branco de leite em pó, delicado e cremoso.'],
    ['Brownie tradicional', 'BRW-001', 'Brownies', 'Brownie de chocolate com casquinha crocante e interior úmido.'],
    ['Bolo no pote de chocolate', 'BPT-001', 'Bolos no pote', 'Camadas de bolo de chocolate e recheio cremoso.'],
    ['Bolo no pote de leite em pó', 'BPT-002', 'Bolos no pote', 'Camadas de bolo fofinho com creme de leite em pó.'],
    ['Mini bolo artesanal', 'MBL-001', 'Mini bolos', 'Mini bolo artesanal, ideal para presentear.'],
  ];
  $prodIds = [];
  foreach ($produtos as $ordem => [$nome, $codigo, $cat, $desc]) {
    $prodIds[$nome] = Db::inserir('produtos', [
      'nome' => $nome, 'codigo' => $codigo, 'categoria_id' => $catIds[$cat], 'descricao' => $desc, 'status' => 'em_desenvolvimento', 'ordem' => $ordem,
      'validade_descricao' => 'Definir conforme formulação, processo, embalagem e armazenamento (não usar prazo genérico).',
      'conservacao' => 'Definir conforme receita e orientação técnica.',
    ]);
  }

  // Ficha técnica de EXEMPLO — preços ilustrativos, não são preços de mercado
  $hoje = hojeSP();
  $ings = [
    ['Leite condensado (exemplo)', 'ingrediente', 'Laticínios', 7, 395, 'Leite'],
    ['Chocolate em pó (exemplo)', 'ingrediente', 'Chocolates e cacau', 12, 200, 'Pode conter leite'],
    ['Manteiga (exemplo)', 'ingrediente', 'Laticínios', 12, 200, 'Leite'],
    ['Granulado (exemplo)', 'ingrediente', 'Confeitos', 5, 100, 'Pode conter leite e soja'],
  ];
  $ingIds = [];
  foreach ($ings as [$nome, $tipo, $cat, $preco, $qtd, $alerg]) {
    $id = Db::inserir('ingredientes', ['nome' => $nome, 'tipo' => $tipo, 'categoria' => $cat, 'unidade' => 'g', 'preco_compra' => $preco,
      'quantidade_compra' => $qtd, 'alergenicos' => $alerg, 'exemplo' => 1, 'data_compra' => $hoje]);
    $ingIds[] = $id;
    Db::inserir('historico_precos', ['ingrediente_id' => $id, 'preco' => $preco, 'quantidade' => $qtd, 'data' => $hoje, 'origem' => 'cadastro', 'observacoes' => 'Preço ilustrativo de exemplo']);
  }
  $rec = Db::inserir('receitas', [
    'nome' => 'Brigadeiro tradicional (experimental)', 'produto_id' => $prodIds['Brigadeiro tradicional'], 'categoria' => 'Brigadeiros gourmet',
    'rendimento' => 25, 'peso_porcao' => 'aprox. 20 g', 'tempo_preparo_min' => 60, 'exemplo' => 1,
    'instrucoes' => "1. Em fogo baixo, misture o leite condensado, o chocolate em pó e a manteiga.\n2. Mexa sem parar até desgrudar do fundo da panela.\n3. Transfira para um recipiente untado, cubra com filme em contato e deixe esfriar.\n4. Enrole porções de aprox. 20 g e passe no granulado.",
    'observacoes' => 'EXEMPLO ILUSTRATIVO: quantidades e preços editáveis, não representam preços reais de mercado. Rendimento hipotético de 25 unidades.',
  ]);
  foreach ([395, 30, 10, 80] as $i => $q) Db::inserir('itens_receita', ['receita_id' => $rec, 'ingrediente_id' => $ingIds[$i], 'quantidade' => $q, 'ordem' => $i]);
  Db::exec('UPDATE produtos SET receita_id = :r WHERE id = :p AND confeitaria_id = @cid', ['r' => $rec, 'p' => $prodIds['Brigadeiro tradicional']]);
  recalcularReceita($rec, 'Exemplo inicial', null);
}
