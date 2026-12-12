<?php
/**
 * Loja do cliente (/loja/{slug}): horários e status ABERTO/FECHADO, cardápio do dia, frete por região,
 * conta do cliente, sacola/checkout, acompanhamento de pedidos, postagens e atendimento.
 * Pagamento online NÃO está ativo: sem provedor configurado, a confirmação de pagamento é feita pela equipe
 * (Pix conferido, dinheiro/cartão na entrega ou retirada). O navegador nunca confirma pagamento.
 */
declare(strict_types=1);

// ===================================================================== contexto da loja
function contextoLoja(string $slug): array {
  if (!preg_match('/^[a-z0-9-]{1,80}$/', $slug)) erro(404, 'Loja não encontrada.');
  $c = Db::um('SELECT * FROM confeitarias WHERE slug = :s', ['s' => $slug]);
  if (!$c) erro(404, 'Loja não encontrada.');
  // Pré-visualização para a equipe mesmo com a loja desativada
  $equipe = false;
  if (!$c['loja_ativa']) {
    iniciarSessao();
    $equipe = !empty($_SESSION['cid']) && $_SESSION['cid'] === $c['id'] && Db::valor("SELECT 1 FROM usuarios WHERE id = :u AND papel IN ('admin','operador','cliente') AND ativo = 1", ['u' => $_SESSION['uid'] ?? '']);
    session_write_close();
    if (!$equipe) erro(404, 'Esta loja ainda não está disponível.');
  }
  Ctx::$cid = $c['id'];
  Db::exec('SET @cid = :c', ['c' => $c['id']]);
  return $c;
}
/** O cliente logado só usa a loja da própria confeitaria. */
function clienteAtual(): array {
  $cid = Ctx::$usuario['cliente_id'] ?? null;
  if (!$cid) erro(403, 'Esta área é para clientes. Cadastre-se na loja para comprar.');
  $c = Db::um('SELECT * FROM clientes WHERE id = :id AND confeitaria_id = @cid', ['id' => $cid]);
  if (!$c || $c['anonimizado_em']) erro(403, 'Cadastro de cliente indisponível.');
  return $c;
}

// ===================================================================== horários e status
function agoraLocal(): DateTimeImmutable { return new DateTimeImmutable('now', tzLocal()); }
/** Intervalos de funcionamento de uma data (considera exceções e feriados). */
function intervalosDoDia(string $data): array {
  $ex = Db::um('SELECT * FROM excecoes_funcionamento WHERE confeitaria_id = @cid AND data = :d', ['d' => $data]);
  if ($ex) return $ex['fechado'] ? [] : [[substr($ex['abre'], 0, 5), substr($ex['fecha'], 0, 5), $ex['descricao']]];
  return array_map(fn($h) => [substr($h['abre'], 0, 5), substr($h['fecha'], 0, 5), null],
    Db::todos('SELECT abre, fecha FROM horarios_funcionamento WHERE confeitaria_id = @cid AND dia_semana = :d ORDER BY abre', ['d' => diaSemana($data)]));
}
function statusLoja(array $conf, ?DateTimeImmutable $agora = null): array {
  $agora ??= agoraLocal();
  $hoje = $agora->format('Y-m-d');
  $hora = $agora->format('H:i');
  if ($conf['fechado_temporariamente']) return ['aberto' => false, 'motivo' => $conf['mensagem_fechado'] ?: 'Fechado temporariamente.', 'proxima_abertura' => null];
  foreach (intervalosDoDia($hoje) as [$a, $f]) if ($hora >= $a && $hora < $f) return ['aberto' => true, 'fecha_as' => $f, 'motivo' => null, 'proxima_abertura' => null];
  // próxima abertura (até 14 dias)
  for ($i = 0; $i <= 14; $i++) {
    $d = addDias($hoje, $i);
    foreach (intervalosDoDia($d) as [$a]) {
      if ($i === 0 && $a <= $hora) continue;
      return ['aberto' => false, 'motivo' => 'Fora do horário de atendimento.', 'proxima_abertura' => ['data' => $d, 'hora' => $a]];
    }
  }
  return ['aberto' => false, 'motivo' => 'Sem horário de funcionamento cadastrado.', 'proxima_abertura' => null];
}

// ===================================================================== cardápio e frete
function urlImagemLoja(?string $url, string $slug): ?string {
  if (!$url) return null;
  if (preg_match('#/arquivos/([0-9a-f-]{36})/([0-9a-f-]{36}\.(?:jpg|png|webp))$#', $url, $m)) return baseApi() . "/loja/$slug/imagem/{$m[2]}";
  return preg_match('#^https://#', $url) ? $url : null;
}
function cardapioDoDia(string $data, string $slug, bool $bloquear = false): array {
  $rows = Db::todos(
    "SELECT cd.id AS cardapio_id, cd.produto_id, cd.quantidade_disponivel, cd.preco_especial, cd.especial, cd.ordem,
            p.nome, p.descricao, p.foto_url, p.preco_venda, p.preco_promocional, p.ingredientes_texto, p.tempo_producao_min, p.peso, p.tamanho, p.estoque_pronto, p.status,
            c.nome AS categoria_nome,
            COALESCE((SELECT sum(i.quantidade) FROM itens_pedido i JOIN pedidos pe ON pe.id = i.pedido_id
                       WHERE i.produto_id = cd.produto_id AND pe.confeitaria_id = @cid AND pe.data = cd.data AND pe.canal IN ('site','app') AND pe.status <> 'cancelado'), 0) AS vendido
       FROM cardapio_dia cd JOIN produtos p ON p.id = cd.produto_id LEFT JOIN categorias c ON c.id = p.categoria_id
      WHERE cd.confeitaria_id = @cid AND cd.data = :d AND p.status = 'ativo'
      ORDER BY cd.especial DESC, cd.ordem, p.nome" . ($bloquear ? ' FOR UPDATE' : ''), ['d' => $data]);
  return array_map(function ($r) use ($slug) {
    $preco = $r['preco_especial'] ?? (($r['preco_promocional'] ?? 0) > 0 ? $r['preco_promocional'] : $r['preco_venda']);
    $disp = $r['quantidade_disponivel'] === null ? null : max(0, $r['quantidade_disponivel'] - $r['vendido']);
    return ['produto_id' => $r['produto_id'], 'nome' => $r['nome'], 'descricao' => $r['descricao'], 'foto_url' => urlImagemLoja($r['foto_url'], $slug),
      'preco' => (float)$preco, 'preco_original' => $preco != $r['preco_venda'] ? $r['preco_venda'] : null, 'ingredientes' => $r['ingredientes_texto'],
      'tempo_preparo_min' => $r['tempo_producao_min'], 'peso' => $r['peso'], 'tamanho' => $r['tamanho'], 'categoria' => $r['categoria_nome'],
      'especial' => $r['especial'], 'disponivel' => $disp, 'esgotado' => $disp !== null && $disp <= 0, 'pronta_entrega' => $r['estoque_pronto'] > 0];
  }, array_filter($rows, fn($r) => $r['preco_venda'] > 0 || $r['preco_especial'] > 0));
}
function limparCep(?string $cep): ?string { $c = preg_replace('/\D/', '', (string)$cep); return strlen($c) === 8 ? $c : null; }
function semAcento(string $s): string { return gerarSlug($s); }
function calcularFrete(array $conf, string $modalidade, ?string $cep, ?string $bairro): array {
  if ($modalidade === 'retirada') {
    if (!$conf['retirada_disponivel']) erro(400, 'Retirada no local indisponível.');
    return ['disponivel' => true, 'modalidade' => 'retirada', 'taxa' => 0.0, 'prazo_min' => 0, 'regiao' => null, 'regiao_id' => null, 'pedido_minimo' => 0.0];
  }
  $c = limparCep($cep);
  $b = $bairro ? semAcento($bairro) : null;
  foreach (Db::todos('SELECT * FROM regioes_entrega WHERE confeitaria_id = @cid AND ativo = 1 ORDER BY taxa, nome') as $r) {
    $porCep = $c && $r['cep_inicio'] && $r['cep_fim'] && $c >= $r['cep_inicio'] && $c <= $r['cep_fim'];
    $porBairro = $b && $r['bairros'] && in_array($b, array_map(fn($x) => semAcento($x), preg_split('/[,;\n]+/', $r['bairros'])), true);
    if ($porCep || $porBairro) return ['disponivel' => true, 'modalidade' => 'entrega', 'taxa' => (float)$r['taxa'], 'prazo_min' => (int)$r['prazo_min'],
      'regiao' => $r['nome'], 'regiao_id' => $r['id'], 'pedido_minimo' => (float)$r['pedido_minimo']];
  }
  return ['disponivel' => false, 'modalidade' => 'entrega', 'taxa' => null, 'prazo_min' => null, 'regiao' => null, 'regiao_id' => null,
    'mensagem' => 'Ainda não entregamos neste endereço. Escolha retirada ou fale com a confeitaria.'];
}
function infoLoja(array $c): array {
  $dias = [];
  foreach (Db::todos('SELECT dia_semana, abre, fecha FROM horarios_funcionamento WHERE confeitaria_id = @cid ORDER BY dia_semana, abre') as $h) {
    $dias[] = ['dia_semana' => $h['dia_semana'], 'abre' => substr($h['abre'], 0, 5), 'fecha' => substr($h['fecha'], 0, 5)];
  }
  return [
    'nome' => $c['nome'], 'slug' => $c['slug'], 'slogan' => $c['slogan'], 'cor_primaria' => $c['cor_primaria'], 'logo_url' => urlImagemLoja($c['logo_url'], $c['slug']),
    'whatsapp' => $c['whatsapp'], 'instagram' => $c['instagram'], 'loja_ativa' => $c['loja_ativa'], 'status' => statusLoja($c), 'horarios' => $dias,
    'excecoes' => Db::todos('SELECT data, fechado, abre, fecha, descricao FROM excecoes_funcionamento WHERE confeitaria_id = @cid AND data BETWEEN :a AND :b ORDER BY data',
      ['a' => hojeSP(), 'b' => addDias(hojeSP(), 30)]),
    'retirada_disponivel' => $c['retirada_disponivel'], 'endereco_retirada' => $c['endereco_retirada'], 'pedido_minimo' => (float)$c['pedido_minimo'],
    'tempo_base_preparo_min' => (int)$c['tempo_base_preparo_min'],
    'formas_pagamento' => array_map(fn($f) => ['codigo' => $f['codigo'], 'nome' => $f['nome']], formasPagamento()),
    'chave_pix' => $c['chave_pix'], 'pagamento_online' => false,
    'aviso_pagamento' => 'O pagamento é feito na entrega/retirada ou por Pix. O pedido só é considerado pago depois da conferência da confeitaria.',
  ];
}

// ===================================================================== rotas públicas
/**
 * Área do cliente (/cliente): descobre a loja quando a instalação tem uma única loja online ativa.
 * Com várias lojas, não lista nenhuma (cada confeitaria divulga o próprio link).
 */
Rotas::publica('GET', '/loja-padrao', function () {
  $l = Db::todos('SELECT nome, slug FROM confeitarias WHERE loja_ativa = 1 AND slug IS NOT NULL LIMIT 2');
  return count($l) === 1 ? ['slug' => $l[0]['slug'], 'nome' => $l[0]['nome']] : ['slug' => null, 'nome' => null];
});
Rotas::publica('GET', '/loja/{slug}', fn($a) => infoLoja(contextoLoja($a['slug'])));
Rotas::publica('GET', '/loja/{slug}/cardapio', function ($a) {
  $c = contextoLoja($a['slug']);
  $data = hojeSP();
  return ['data' => $data, 'itens' => cardapioDoDia($data, $c['slug']), 'status' => statusLoja($c)];
});
Rotas::publica('GET', '/loja/{slug}/postagens', function ($a) {
  $c = contextoLoja($a['slug']);
  return array_map(fn($p) => $p + ['imagem_url' => urlImagemLoja($p['imagem_url'], $c['slug'])],
    Db::todos('SELECT id, titulo, texto, imagem_url, fixado, publicado_em FROM postagens WHERE confeitaria_id = @cid AND publicado = 1 ORDER BY fixado DESC, publicado_em DESC LIMIT 50'));
});
/** Imagens públicas da loja: só fotos de produtos ativos, postagens publicadas e o logotipo. */
Rotas::publica('GET', '/loja/{slug}/imagem/{nome}', function ($a) {
  $c = contextoLoja($a['slug']);
  if (!preg_match('/^[0-9a-f-]{36}\.(jpg|png|webp)$/', $a['nome'], $m)) erro(404, 'Imagem não encontrada.');
  $sufixo = '%/arquivos/' . $c['id'] . '/' . $a['nome'];
  $usada = Db::valor("SELECT 1 FROM produtos WHERE confeitaria_id = @cid AND status = 'ativo' AND foto_url LIKE :s
                      UNION SELECT 1 FROM postagens WHERE confeitaria_id = @cid AND publicado = 1 AND imagem_url LIKE :s2
                      UNION SELECT 1 FROM confeitarias WHERE id = @cid AND logo_url LIKE :s3 LIMIT 1", ['s' => $sufixo, 's2' => $sufixo, 's3' => $sufixo]);
  $arq = pastaUploads() . '/' . $c['id'] . '/' . $a['nome'];
  if (!$usada || !is_file($arq)) erro(404, 'Imagem não encontrada.');
  return new RespostaArquivo($arq, array_search($m[1], TIPOS_ARQUIVO, true));
});
Rotas::publica('POST', '/loja/{slug}/frete', function ($a) {
  $c = contextoLoja($a['slug']);
  $d = validar(['modalidade' => ['enum', 'valores' => ['entrega', 'retirada']], 'cep' => ['textoOpc', 'max' => 9], 'bairro' => ['textoOpc', 'max' => 120]], Req::$corpo);
  return calcularFrete($c, $d['modalidade'], $d['cep'], $d['bairro']);
});

/** Cadastro do cliente na loja (cria cadastro de cliente + acesso com perfil "cliente"). */
Rotas::publica('POST', '/loja/{slug}/cadastro', function ($a) {
  $c = contextoLoja($a['slug']);
  return criarContaCliente($c['id'], Req::$corpo);
});
/** Cria cadastro de cliente + acesso com perfil "cliente" (fixo: o perfil nunca vem do formulário). */
function criarContaCliente(string $confeitariaId, array $b): array {
  $d = validar(['nome' => T(120, 2, 'informe seu nome'), 'email' => ['email'], 'telefone' => T(40, 8, 'informe um telefone com DDD'),
    'consentimento_contato' => ['bool', 'padrao' => false]], $b);
  $senha = validarSenha($b['senha'] ?? null);
  if (($b['aceite_termos'] ?? null) !== true) erro(400, 'Dados inválidos. aceite_termos: é necessário aceitar a política de privacidade');
  limitar('regcli:' . ip());
  if (Db::valor('SELECT 1 FROM usuarios WHERE email = :e', ['e' => $d['email']])) erro(409, 'Já existe uma conta com este e-mail. Entre com sua senha ou recupere o acesso.');
  Ctx::$cid = $confeitariaId;
  Db::exec('SET @cid = :c', ['c' => $confeitariaId]);
  $cliId = Db::inserir('clientes', ['nome' => $d['nome'], 'telefone' => $d['telefone'], 'email' => $d['email'], 'consentimento_contato' => $d['consentimento_contato']]);
  $uid = uuid();
  Db::exec("INSERT INTO usuarios (id, confeitaria_id, nome, email, senha_hash, papel, telefone, cliente_id, preferencias) VALUES (:id, :c, :n, :e, :h, 'cliente', :t, :cl, '{}')",
    ['id' => $uid, 'c' => $confeitariaId, 'n' => $d['nome'], 'e' => $d['email'], 'h' => password_hash($senha, PASSWORD_BCRYPT, ['cost' => 12]), 't' => $d['telefone'], 'cl' => $cliId]);
  emitirSessao(['id' => $uid, 'confeitaria_id' => $confeitariaId]);
  criado();
  return ['usuario' => ['id' => $uid, 'nome' => $d['nome'], 'email' => $d['email'], 'papel' => 'cliente']];
}

// Pagamento online: só com provedor oficial configurado (não simulado)
Rotas::publica('POST', '/pagamentos/webhook/{provedor}', function () {
  erro(503, 'Nenhum provedor de pagamento online está configurado. Notificação recusada.');
});

// ===================================================================== área do cliente (logado)
const ESQ_DADOS_CLIENTE = [
  'nome' => ['texto', 'max' => 120, 'min' => 2], 'telefone' => ['texto', 'max' => 40, 'min' => 8, 'msg' => 'informe um telefone com DDD'], 'cep' => ['textoOpc', 'max' => 9], 'endereco' => ['textoOpc', 'max' => 255],
  'numero' => ['textoOpc', 'max' => 20], 'complemento' => ['textoOpc', 'max' => 120], 'bairro' => ['textoOpc', 'max' => 120], 'cidade' => ['textoOpc', 'max' => 120],
  'consentimento_contato' => ['bool', 'padrao' => false],
];
Rotas::get('/cliente/conta', function () {
  $c = clienteAtual();
  $conf = Db::um('SELECT nome, slug FROM confeitarias WHERE id = @cid');
  return ['cliente' => array_intersect_key($c, ESQ_DADOS_CLIENTE + ['id' => 1, 'email' => 1, 'created_at' => 1]), 'loja' => $conf, 'email' => Ctx::$usuario['email']];
});
Rotas::put('/cliente/conta', function () {
  $c = clienteAtual();
  $d = validar(ESQ_DADOS_CLIENTE, Req::$corpo);
  Db::atualizar('clientes', $c['id'], $d);
  Db::exec('UPDATE usuarios SET nome = :n, telefone = :t WHERE id = @uid', ['n' => $d['nome'], 't' => $d['telefone']]);
  return ['ok' => true];
});
Rotas::get('/cliente/meus-dados', function () {
  $c = clienteAtual();
  return ['cliente' => $c, 'pedidos' => Db::todos('SELECT p.numero, p.data, p.status, p.total, p.forma_pagamento, p.pago FROM pedidos p WHERE p.cliente_id = :c AND p.confeitaria_id = @cid ORDER BY p.data DESC', ['c' => $c['id']]),
    'atendimentos' => Db::todos('SELECT a.assunto, m.autor_tipo, m.texto, m.created_at FROM atendimentos a JOIN mensagens_atendimento m ON m.atendimento_id = a.id WHERE a.cliente_id = :c AND a.confeitaria_id = @cid ORDER BY m.created_at', ['c' => $c['id']])];
});
/** Exclusão da conta (LGPD): anonimiza os dados pessoais e mantém os registros fiscais dos pedidos. */
Rotas::post('/cliente/excluir-conta', function () {
  $c = clienteAtual();
  $b = Req::$corpo;
  $h = Db::valor('SELECT senha_hash FROM usuarios WHERE id = @uid');
  if (!password_verify((string)($b['senha'] ?? ''), (string)$h)) erro(400, 'Senha incorreta.');
  if (($b['confirmacao'] ?? '') !== 'EXCLUIR') erro(400, 'Digite EXCLUIR para confirmar.');
  Db::exec('UPDATE clientes SET exclusao_solicitada_em = UTC_TIMESTAMP() WHERE id = :id', ['id' => $c['id']]);
  anonimizarCliente($c['id'], 'Exclusão solicitada pelo próprio titular na área do cliente');
  iniciarSessao(); $_SESSION = []; session_destroy();
  return ['ok' => true, 'mensagem' => 'Seus dados pessoais foram removidos. Registros fiscais dos pedidos foram mantidos sem identificação, como exige a lei.'];
});

function pedidoDoCliente(string $id): array {
  $c = clienteAtual();
  $p = Db::um('SELECT id, numero, data, horario, status, canal, forma_pagamento, pago, entrega, endereco_entrega, taxa_entrega, desconto, subtotal, total, observacoes, previsao_pronto_em, created_at
                 FROM pedidos WHERE id = :id AND confeitaria_id = @cid AND cliente_id = :c', ['id' => $id, 'c' => $c['id']]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  return $p;
}
Rotas::get('/cliente/pedidos', function () {
  $c = clienteAtual();
  $rows = Db::todos('SELECT id, numero, data, status, total, pago, entrega, previsao_pronto_em, created_at FROM pedidos WHERE cliente_id = :c AND confeitaria_id = @cid ORDER BY created_at DESC LIMIT 200', ['c' => $c['id']]);
  foreach ($rows as &$r) $r['itens'] = Db::todos('SELECT descricao, quantidade, preco_unitario FROM itens_pedido WHERE pedido_id = :p', ['p' => $r['id']]);
  return $rows;
});
Rotas::get('/cliente/pedidos/{id}', function ($a) {
  $p = pedidoDoCliente($a['id']);
  $p['itens'] = Db::todos('SELECT descricao, quantidade, preco_unitario, subtotal FROM itens_pedido WHERE pedido_id = :p', ['p' => $p['id']]);
  $p['acompanhamento'] = Db::todos('SELECT status_novo AS status, data FROM historico_pedidos WHERE pedido_id = :p AND confeitaria_id = @cid AND (status_anterior IS NULL OR status_anterior <> status_novo) ORDER BY data', ['p' => $p['id']]);
  $p['chave_pix'] = Db::valor('SELECT chave_pix FROM confeitarias WHERE id = @cid');
  return $p;
});

/** Checkout: preços, disponibilidade, frete e horário conferidos no servidor. */
Rotas::post('/cliente/pedidos', function () {
  $cli = clienteAtual();
  $conf = configConfeitaria();
  if (!$conf['loja_ativa']) erro(409, 'A loja não está recebendo pedidos.');
  $st = statusLoja($conf);
  if (!$st['aberto']) erro(409, 'Estamos fechados agora. ' . ($st['proxima_abertura'] ? 'Voltamos em ' . dataBR($st['proxima_abertura']['data']) . ' às ' . $st['proxima_abertura']['hora'] . '.' : ''));
  $d = validar([
    'itens' => ['lista', 'min' => 1, 'msgMin' => 'sua sacola está vazia', 'item' => ['produto_id' => UUIDR('produto inválido'), 'quantidade' => ['inteiro', 'positivo' => true, 'max' => 500]]],
    'modalidade' => ['enum', 'valores' => ['entrega', 'retirada']],
    'cep' => ['textoOpc', 'max' => 9], 'endereco' => ['textoOpc', 'max' => 255], 'numero' => ['textoOpc', 'max' => 20], 'complemento' => ['textoOpc', 'max' => 120],
    'bairro' => ['textoOpc', 'max' => 120], 'cidade' => ['textoOpc', 'max' => 120],
    'forma_pagamento' => T(30, 1, 'escolha a forma de pagamento'), 'troco_para' => ['dinheiroOpc'], 'observacoes' => ['textoOpc', 'max' => 1000],
    'chave_idempotencia' => UUIDO,
  ], Req::$corpo);
  if ($d['chave_idempotencia'] && ($ex = Db::um('SELECT id, numero FROM pedidos WHERE confeitaria_id = @cid AND chave_idempotencia = :k AND cliente_id = :c', ['k' => $d['chave_idempotencia'], 'c' => $cli['id']]))) {
    return ['id' => $ex['id'], 'numero' => $ex['numero'], 'duplicada' => true];
  }
  $forma = formaPagamento($d['forma_pagamento']);
  if ($d['modalidade'] === 'entrega' && (!$d['endereco'] || !$d['numero'] || !$d['bairro'])) erro(400, 'Dados inválidos. Informe endereço, número e bairro para entrega.');
  $frete = calcularFrete($conf, $d['modalidade'], $d['cep'], $d['bairro']);
  if (!$frete['disponivel']) erro(409, $frete['mensagem']);
  $hoje = hojeSP();
  $cardapio = [];
  foreach (cardapioDoDia($hoje, $conf['slug'], true) as $it) $cardapio[$it['produto_id']] = $it; // trava as linhas do cardápio (evita vender além do disponível)
  $itens = []; $qtd = []; $sub = '0'; $tempo = 0;
  foreach ($d['itens'] as $it) $qtd[$it['produto_id']] = ($qtd[$it['produto_id']] ?? 0) + $it['quantidade'];
  foreach ($qtd as $pid => $q) {
    $c = $cardapio[$pid] ?? erro(409, 'Um dos produtos não está no cardápio de hoje. Atualize a página.');
    if ($c['disponivel'] !== null && $q > $c['disponivel']) erro(409, "Restam apenas " . qtd($c['disponivel']) . " unidade(s) de {$c['nome']}.");
    $itens[] = ['produto_id' => $pid, 'descricao' => null, 'quantidade' => $q, 'preco_unitario' => $c['preco']];
    $sub = d_add($sub, d_mul($q, $c['preco']));
    if (!$c['pronta_entrega']) $tempo = max($tempo, (int)($c['tempo_preparo_min'] ?? 0));
  }
  $minimo = max((float)$conf['pedido_minimo'], (float)($frete['pedido_minimo'] ?? 0));
  if (d_cmp($sub, $minimo) < 0) erro(409, 'Pedido mínimo: R$ ' . brl($minimo) . '.');
  $minutos = (int)$conf['tempo_base_preparo_min'] + $tempo + (int)$frete['prazo_min'];
  $endereco = $d['modalidade'] === 'entrega' ? trim("{$d['endereco']}, {$d['numero']}" . ($d['complemento'] ? " — {$d['complemento']}" : '') . " — {$d['bairro']}" . ($d['cidade'] ? ", {$d['cidade']}" : '') . ($d['cep'] ? " — CEP {$d['cep']}" : '')) : null;
  $obs = trim(($d['observacoes'] ?? '') . ($forma['codigo'] === 'dinheiro' && $d['troco_para'] ? "\nTroco para R$ " . brl((float)$d['troco_para']) : ''));
  $agora = agoraLocal();
  $id = gravarPedido([
    'cliente_id' => $cli['id'], 'campanha_id' => null, 'data' => $hoje, 'horario' => $agora->format('H:i:s'), 'canal' => 'site', 'forma_pagamento' => $forma['codigo'],
    'pago' => false, 'entrega' => $d['modalidade'] === 'entrega', 'endereco_entrega' => $endereco, 'taxa_entrega' => $frete['taxa'], 'desconto' => 0,
    'taxa_plataforma_percentual' => 0, 'taxa_pagamento_percentual' => (float)($forma['taxa'] ?? 0), 'observacoes' => $obs ?: null, 'status' => 'aguardando_confirmacao', 'itens' => $itens,
  ], null, ['chave_idempotencia' => $d['chave_idempotencia'], 'regiao_entrega_id' => $frete['regiao_id'],
    'previsao_pronto_em' => $agora->modify("+$minutos minutes")->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s')]);
  // Guarda o endereço no cadastro para os próximos pedidos
  if ($d['modalidade'] === 'entrega') Db::atualizar('clientes', $cli['id'], array_intersect_key($d, array_flip(['cep', 'endereco', 'numero', 'complemento', 'bairro', 'cidade'])));
  $p = Db::um('SELECT numero, total, previsao_pronto_em FROM pedidos WHERE id = :id', ['id' => $id]);
  criado();
  return ['id' => $id, 'numero' => $p['numero'], 'total' => $p['total'], 'previsao' => $p['previsao_pronto_em'], 'minutos_estimados' => $minutos,
    'aviso' => 'Previsão estimada, não garantida: depende da confirmação e da fila de produção.', 'chave_pix' => $forma['codigo'] === 'pix' ? $conf['chave_pix'] : null];
});
Rotas::post('/cliente/pedidos/{id}/cancelar', function ($a) {
  $p = pedidoDoCliente($a['id']);
  if (!in_array($p['status'], ['recebido', 'aguardando_confirmacao'], true)) erro(409, 'O pedido já foi confirmado. Para cancelar, fale com a confeitaria pelo atendimento.');
  return cancelarPedido($p['id'], ['motivo' => 'Cancelado pelo cliente: ' . mb_substr(trim((string)(Req::$corpo['motivo'] ?? 'sem motivo informado')), 0, 400), 'devolver_estoque' => true], true);
});

// ===================================================================== recados do administrador para clientes (somente leitura)
Rotas::get('/cliente/recados', function () {
  exigirPapel('cliente');
  return Db::todos("SELECT r.id, r.tipo, r.titulo, r.texto, r.importante, r.created_at,
                           EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid) AS lido
                      FROM recados r WHERE r.confeitaria_id = @cid AND r.publico = 'clientes' AND (r.destinatario_id IS NULL OR r.destinatario_id = @uid)
                     ORDER BY r.created_at DESC LIMIT 200");
});
Rotas::get('/cliente/recados/nao-lidos', function () {
  exigirPapel('cliente');
  return ['total' => (int)Db::valor("SELECT count(*) FROM recados r WHERE r.confeitaria_id = @cid AND r.publico = 'clientes' AND (r.destinatario_id IS NULL OR r.destinatario_id = @uid)
                                       AND NOT EXISTS(SELECT 1 FROM recados_lidos l WHERE l.recado_id = r.id AND l.usuario_id = @uid)")];
});
Rotas::post('/cliente/recados/{id}/lido', function ($a) {
  exigirPapel('cliente');
  if (!Db::valor("SELECT 1 FROM recados WHERE id = :id AND confeitaria_id = @cid AND publico = 'clientes' AND (destinatario_id IS NULL OR destinatario_id = @uid)", ['id' => $a['id']])) erro(404, 'Recado não encontrado.');
  Db::exec('INSERT IGNORE INTO recados_lidos (recado_id, usuario_id) VALUES (:r, @uid)', ['r' => $a['id']]);
  return ['ok' => true];
});

// ===================================================================== atendimento (chat cliente ↔ equipe)
function avisoForaDoHorario(string $atendimentoId): void {
  $conf = configConfeitaria();
  $st = statusLoja($conf);
  if ($st['aberto']) return;
  $recente = Db::valor("SELECT 1 FROM mensagens_atendimento WHERE atendimento_id = :a AND autor_tipo = 'sistema' AND created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR", ['a' => $atendimentoId]);
  if ($recente) return;
  $txt = 'Mensagem automática: estamos fora do horário de atendimento. ' . ($st['proxima_abertura'] ? 'Responderemos a partir de ' . dataBR($st['proxima_abertura']['data']) . ' às ' . $st['proxima_abertura']['hora'] . '.' : 'Responderemos assim que possível.');
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $atendimentoId, 'autor_tipo' => 'sistema', 'texto' => $txt, 'lida_equipe' => true]);
}
function atendimentoDoCliente(string $id): array {
  $c = clienteAtual();
  $a = Db::um('SELECT * FROM atendimentos WHERE id = :id AND confeitaria_id = @cid AND cliente_id = :c', ['id' => $id, 'c' => $c['id']]);
  return $a ?? erro(404, 'Atendimento não encontrado.');
}
Rotas::get('/cliente/atendimentos', function () {
  $c = clienteAtual();
  return Db::todos("SELECT a.*, (SELECT count(*) FROM mensagens_atendimento m WHERE m.atendimento_id = a.id AND m.autor_tipo <> 'cliente' AND m.lida_cliente = 0) AS nao_lidas
                      FROM atendimentos a WHERE a.cliente_id = :c AND a.confeitaria_id = @cid ORDER BY a.ultima_mensagem_em DESC", ['c' => $c['id']]);
});
Rotas::post('/cliente/atendimentos', function () {
  $c = clienteAtual();
  $d = validar(['assunto' => T(160, 2, 'informe o assunto'), 'texto' => T(4000, 1, 'escreva a mensagem'), 'pedido_id' => UUIDO], Req::$corpo);
  if ($d['pedido_id']) pedidoDoCliente($d['pedido_id']);
  $id = Db::inserir('atendimentos', ['cliente_id' => $c['id'], 'assunto' => $d['assunto'], 'pedido_id' => $d['pedido_id']]);
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $id, 'autor_tipo' => 'cliente', 'autor_id' => Ctx::$uid, 'texto' => $d['texto'], 'lida_cliente' => true]);
  avisoForaDoHorario($id);
  criado();
  return ['id' => $id];
});
function mensagensAtendimento(string $id, string $lado): array {
  $col = $lado === 'cliente' ? 'lida_cliente' : 'lida_equipe';
  $outro = $lado === 'cliente' ? "autor_tipo <> 'cliente'" : "autor_tipo = 'cliente'";
  Db::exec("UPDATE mensagens_atendimento SET $col = 1 WHERE atendimento_id = :a AND confeitaria_id = @cid AND $outro", ['a' => $id]);
  return Db::todos("SELECT m.id, m.autor_tipo, m.texto, m.created_at, m.lida_cliente, m.lida_equipe, CASE WHEN m.autor_tipo = 'equipe' THEN u.nome END AS autor_nome
                      FROM mensagens_atendimento m LEFT JOIN usuarios u ON u.id = m.autor_id
                     WHERE m.atendimento_id = :a AND m.confeitaria_id = @cid ORDER BY m.created_at", ['a' => $id]);
}
Rotas::get('/cliente/atendimentos/{id}/mensagens', function ($a) {
  $at = atendimentoDoCliente($a['id']);
  return ['atendimento' => $at, 'mensagens' => mensagensAtendimento($at['id'], 'cliente')];
});
Rotas::post('/cliente/atendimentos/{id}/mensagens', function ($a) {
  $at = atendimentoDoCliente($a['id']);
  $d = validar(['texto' => T(4000, 1, 'escreva a mensagem')], Req::$corpo);
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $at['id'], 'autor_tipo' => 'cliente', 'autor_id' => Ctx::$uid, 'texto' => $d['texto'], 'lida_cliente' => true]);
  Db::exec("UPDATE atendimentos SET status = 'aberto', ultima_mensagem_em = CURRENT_TIMESTAMP(6) WHERE id = :id", ['id' => $at['id']]);
  avisoForaDoHorario($at['id']);
  criado();
  return ['ok' => true];
});

// Lado da equipe
Rotas::get('/atendimentos', function () {
  exigirPapel(...EQUIPE);
  $p = [];
  $w = 'a.confeitaria_id = @cid';
  if (in_array(Req::q('status'), ['aberto', 'encerrado'], true)) { $w .= ' AND a.status = :s'; $p['s'] = Req::q('status'); }
  return Db::todos("SELECT a.*, c.nome AS cliente_nome, c.telefone AS cliente_telefone, pe.numero AS pedido_numero,
                           (SELECT count(*) FROM mensagens_atendimento m WHERE m.atendimento_id = a.id AND m.autor_tipo = 'cliente' AND m.lida_equipe = 0) AS nao_lidas
                      FROM atendimentos a JOIN clientes c ON c.id = a.cliente_id LEFT JOIN pedidos pe ON pe.id = a.pedido_id
                     WHERE $w ORDER BY a.status = 'aberto' DESC, a.ultima_mensagem_em DESC LIMIT 300", $p);
});
Rotas::get('/atendimentos/nao-lidas', function () {
  exigirPapel(...EQUIPE);
  return ['total' => (int)Db::valor("SELECT count(*) FROM mensagens_atendimento WHERE confeitaria_id = @cid AND autor_tipo = 'cliente' AND lida_equipe = 0")];
});
Rotas::get('/atendimentos/{id}/mensagens', function ($a) {
  exigirPapel(...EQUIPE);
  $at = Db::um('SELECT a.*, c.nome AS cliente_nome FROM atendimentos a JOIN clientes c ON c.id = a.cliente_id WHERE a.id = :id AND a.confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$at) erro(404, 'Atendimento não encontrado.');
  return ['atendimento' => $at, 'mensagens' => mensagensAtendimento($at['id'], 'equipe')];
});
Rotas::post('/atendimentos/{id}/mensagens', function ($a) {
  exigirPapel(...EQUIPE);
  $d = validar(['texto' => T(4000, 1, 'escreva a mensagem')], Req::$corpo);
  if (!Db::valor('SELECT 1 FROM atendimentos WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']])) erro(404, 'Atendimento não encontrado.');
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $a['id'], 'autor_tipo' => 'equipe', 'autor_id' => Ctx::$uid, 'texto' => $d['texto'], 'lida_equipe' => true]);
  Db::exec("UPDATE atendimentos SET ultima_mensagem_em = CURRENT_TIMESTAMP(6) WHERE id = :id AND confeitaria_id = @cid", ['id' => $a['id']]);
  criado();
  return ['ok' => true];
});
Rotas::post('/atendimentos/{id}/status', function ($a) {
  exigirPapel(...EQUIPE);
  $d = validar(['status' => ['enum', 'valores' => ['aberto', 'encerrado']]], Req::$corpo);
  if (!Db::exec('UPDATE atendimentos SET status = :s WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id'], 's' => $d['status']])
      && !Db::valor('SELECT 1 FROM atendimentos WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']])) erro(404, 'Atendimento não encontrado.');
  return ['ok' => true];
});

// ===================================================================== administração da loja
Rotas::get('/loja-admin/configuracao', function () {
  exigirPapel(...EQUIPE);
  $c = Db::um('SELECT slug, loja_ativa, fechado_temporariamente, mensagem_fechado, tempo_base_preparo_min, retirada_disponivel, endereco_retirada, pedido_minimo, chave_pix FROM confeitarias WHERE id = @cid');
  $c['status'] = statusLoja(configConfeitaria());
  return $c;
});
Rotas::put('/loja-admin/configuracao', function () {
  exigirPapel('admin');
  $d = validar([
    'slug' => ['texto', 'max' => 80, 'min' => 3], 'loja_ativa' => ['bool'], 'fechado_temporariamente' => ['bool'], 'mensagem_fechado' => ['textoOpc', 'max' => 255],
    'tempo_base_preparo_min' => ['inteiro', 'min' => 0, 'max' => 10080], 'retirada_disponivel' => ['bool'], 'endereco_retirada' => ['textoOpc', 'max' => 255],
    'pedido_minimo' => ['dinheiro'],
  ], Req::$corpo);
  $d['slug'] = gerarSlug($d['slug']);
  if (Db::valor('SELECT 1 FROM confeitarias WHERE slug = :s AND id <> @cid', ['s' => $d['slug']])) erro(409, 'Este endereço da loja já está em uso. Escolha outro.');
  Db::exec('UPDATE confeitarias SET ' . implode(', ', array_map(fn($k) => ident($k) . " = :$k", array_keys($d))) . ' WHERE id = @cid', $d);
  auditar('alterar_config_loja', 'confeitarias', Ctx::$cid, null, $d);
  return ['ok' => true, 'slug' => $d['slug']];
});
Rotas::get('/loja-admin/horarios', function () {
  exigirPapel(...EQUIPE);
  return array_map(fn($h) => ['dia_semana' => $h['dia_semana'], 'abre' => substr($h['abre'], 0, 5), 'fecha' => substr($h['fecha'], 0, 5)],
    Db::todos('SELECT dia_semana, abre, fecha FROM horarios_funcionamento WHERE confeitaria_id = @cid ORDER BY dia_semana, abre'));
});
Rotas::put('/loja-admin/horarios', function () {
  exigirPapel('admin');
  $d = validar(['horarios' => ['lista', 'item' => ['dia_semana' => ['inteiro', 'min' => 0, 'max' => 6], 'abre' => ['hora'], 'fecha' => ['hora']]]], Req::$corpo);
  $porDia = [];
  foreach ($d['horarios'] as $h) {
    if ($h['fecha'] <= $h['abre']) erro(400, 'Dados inválidos. O horário de fechamento deve ser depois da abertura.');
    foreach ($porDia[$h['dia_semana']] ?? [] as $o) if ($h['abre'] < $o['fecha'] && $o['abre'] < $h['fecha']) erro(400, 'Dados inválidos. Há horários sobrepostos no mesmo dia.');
    $porDia[$h['dia_semana']][] = $h;
  }
  Db::exec('DELETE FROM horarios_funcionamento WHERE confeitaria_id = @cid');
  foreach ($d['horarios'] as $h) Db::inserir('horarios_funcionamento', $h);
  auditar('alterar_horarios', 'horarios_funcionamento', null, null, $d['horarios']);
  return ['ok' => true];
});
registrarRecurso('/loja-admin/excecoes', [
  'tabela' => 'excecoes_funcionamento',
  'esquema' => ['data' => DATA, 'fechado' => ['bool', 'padrao' => true], 'abre' => ['horaOpc'], 'fecha' => ['horaOpc'], 'descricao' => ['textoOpc', 'max' => 160]],
  'antesSalvar' => function (array &$d) {
    if (array_key_exists('fechado', $d) && !$d['fechado'] && (empty($d['abre']) || empty($d['fecha']) || $d['fecha'] <= $d['abre'])) erro(400, 'Dados inválidos. Informe abertura e fechamento (fechamento depois da abertura) para o horário especial.');
    if (!empty($d['fechado'])) { $d['abre'] = null; $d['fecha'] = null; }
  },
  'ler' => EQUIPE, 'escrever' => ['admin'], 'ordem' => 't.data DESC',
]);
registrarRecurso('/loja-admin/cardapio-dia', [
  'tabela' => 'cardapio_dia',
  'select' => 'SELECT t.*, p.nome AS produto_nome, p.preco_venda, p.preco_promocional, p.foto_url, p.status AS produto_status FROM cardapio_dia t JOIN produtos p ON p.id = t.produto_id',
  'esquema' => ['data' => DATA, 'produto_id' => UUIDR('selecione o produto'), 'quantidade_disponivel' => ['numeroOpc', 'min' => 0], 'preco_especial' => ['dinheiroOpc'],
    'especial' => ['bool', 'padrao' => false], 'ordem' => ['inteiro', 'padrao' => 0]],
  'ler' => EQUIPE, 'escrever' => ['admin'], 'ordem' => 't.data DESC, t.especial DESC, t.ordem, p.nome', 'filtros' => ['data'],
]);
Rotas::post('/loja-admin/cardapio-dia/copiar', function () {
  exigirPapel('admin');
  $d = validar(['de' => DATA, 'para' => DATA], Req::$corpo);
  $n = Db::exec('INSERT IGNORE INTO cardapio_dia (id, confeitaria_id, data, produto_id, quantidade_disponivel, preco_especial, especial, ordem)
                 SELECT UUID(), confeitaria_id, :para, produto_id, quantidade_disponivel, preco_especial, especial, ordem FROM cardapio_dia WHERE confeitaria_id = @cid AND data = :de',
    ['de' => $d['de'], 'para' => $d['para']]);
  return ['copiados' => $n];
});
registrarRecurso('/loja-admin/regioes', [
  'tabela' => 'regioes_entrega',
  'esquema' => ['nome' => T(120), 'cep_inicio' => ['textoOpc', 'max' => 9], 'cep_fim' => ['textoOpc', 'max' => 9], 'bairros' => ['textoOpc', 'max' => 5000],
    'taxa' => ['dinheiro', 'padrao' => 0], 'prazo_min' => ['inteiro', 'min' => 0, 'max' => 10080, 'padrao' => 60], 'pedido_minimo' => ['dinheiro', 'padrao' => 0], 'ativo' => ['bool', 'padrao' => true]],
  'antesSalvar' => function (array &$d) {
    foreach (['cep_inicio', 'cep_fim'] as $k) if (array_key_exists($k, $d)) {
      if ($d[$k] === null || $d[$k] === '') { $d[$k] = null; continue; }
      $d[$k] = limparCep($d[$k]) ?? erro(400, "Dados inválidos. $k: CEP deve ter 8 números");
    }
    if (!empty($d['cep_inicio']) && !empty($d['cep_fim']) && $d['cep_fim'] < $d['cep_inicio']) erro(400, 'Dados inválidos. O CEP final deve ser maior que o inicial.');
    if (array_key_exists('bairros', $d) && empty($d['bairros']) && empty($d['cep_inicio'])) erro(400, 'Dados inválidos. Informe uma faixa de CEP ou os bairros atendidos.');
  },
  'ler' => EQUIPE, 'escrever' => ['admin'], 'ordem' => 't.ativo DESC, t.nome',
]);
registrarRecurso('/loja-admin/postagens', [
  'tabela' => 'postagens',
  'esquema' => ['titulo' => T(160), 'texto' => T(10000), 'imagem_url' => URLO(), 'publicado' => ['bool', 'padrao' => false], 'fixado' => ['bool', 'padrao' => false]],
  'antesSalvar' => function (array &$d, ?string $id) {
    if (!$id) $d['autor_id'] = Ctx::$uid;
    if (!empty($d['publicado']) && (!$id || !Db::valor('SELECT publicado_em FROM postagens WHERE id = :id', ['id' => $id]))) $d['publicado_em'] = agoraUTC();
  },
  'ler' => EQUIPE, 'escrever' => ['admin'], 'ordem' => 't.fixado DESC, t.created_at DESC',
]);

/** Confirmação manual de pagamento (Pix conferido no extrato, dinheiro ou cartão na entrega). */
Rotas::post('/pedidos/{id}/confirmar-pagamento', function ($a) {
  exigirPapel(...EQUIPE);
  $d = validar(['metodo' => T(30, 1), 'referencia' => ['textoOpc', 'max' => 120]], Req::$corpo);
  $p = Db::um('SELECT id, total, pago, status FROM pedidos WHERE id = :id AND confeitaria_id = @cid FOR UPDATE', ['id' => $a['id']]);
  if (!$p) erro(404, 'Pedido não encontrado.');
  if ($p['status'] === 'cancelado') erro(409, 'Pedido cancelado.');
  if ($p['pago']) erro(409, 'Este pedido já está pago.');
  Db::inserir('pagamentos', ['pedido_id' => $p['id'], 'provedor' => 'manual', 'metodo' => $d['metodo'], 'valor' => $p['total'], 'status' => 'aprovado',
    'referencia_externa' => null, 'confirmado_por' => Ctx::$uid, 'payload' => $d['referencia'] ? json_encode(['referencia' => $d['referencia']]) : null]);
  Db::exec('UPDATE pedidos SET pago = 1, forma_pagamento = :f WHERE id = :id AND confeitaria_id = @cid', ['id' => $p['id'], 'f' => $d['metodo']]);
  sincronizarEntradas($p['id']);
  historicoPedido($p['id'], $p['status'], $p['status'], 'Pagamento confirmado pela equipe (' . $d['metodo'] . ')');
  auditar('confirmar_pagamento', 'pedidos', $p['id'], $d['referencia'], ['metodo' => $d['metodo'], 'valor' => $p['total']]);
  return ['ok' => true];
});
