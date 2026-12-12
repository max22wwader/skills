<?php
/** Rotas de dashboard, financeiro, alertas, metas, relatórios, escola, configurações e arquivos. */
declare(strict_types=1);

// ===================================================================== DASHBOARD
Rotas::get('/dashboard', function () {
  [$de, $ate] = periodo();
  $hoje = hojeSP();
  $dia = resumoVendas($hoje, $hoje);
  $semana = resumoVendas(inicioSemana($hoje), $hoje);
  $mes = resumoVendas(inicioMes($hoje), $hoje);
  $per = resumoVendas($de, $ate);
  $res = resultado($de, $ate);
  $pend = Db::um("SELECT count(*) q, COALESCE(sum(valor),0) v FROM despesas WHERE confeitaria_id = @cid AND status IN ('pendente','atrasado')");
  $est = Db::um(
    "SELECT (SELECT COALESCE(sum(estoque_pronto),0) FROM produtos WHERE confeitaria_id = @cid AND status <> 'inativo') prontos,
            (SELECT count(*) FROM ingredientes WHERE confeitaria_id = @cid AND ativo = 1 AND quantidade_atual > 0) itens_estoque,
            (SELECT COALESCE(sum(quantidade_atual * preco_compra / quantidade_compra),0) FROM ingredientes WHERE confeitaria_id = @cid AND ativo = 1 AND quantidade_atual > 0) valor_estoque");
  $venc = Db::todos(
    'SELECT i.nome, l.data_validade, l.quantidade_atual, i.unidade FROM lotes_estoque l JOIN ingredientes i ON i.id = l.ingrediente_id
      WHERE l.confeitaria_id = @cid AND l.quantidade_atual > 0 AND l.data_validade IS NOT NULL AND l.data_validade <= :l ORDER BY l.data_validade LIMIT 8',
    ['l' => addDias($hoje, (int)configConfeitaria()['dias_alerta_validade'])]);
  $dias = diasEntre($de, $ate) + 1;
  $passo = $dias > 120 ? 'month' : ($dias > 45 ? 'week' : 'day');
  $cont = Db::um(
    'SELECT (SELECT count(*) FROM pedidos WHERE confeitaria_id = @cid) pedidos, (SELECT count(*) FROM entradas WHERE confeitaria_id = @cid) entradas,
            (SELECT count(*) FROM despesas WHERE confeitaria_id = @cid) despesas, (SELECT count(*) FROM produtos WHERE confeitaria_id = @cid AND preco_venda > 0) produtos_preco,
            (SELECT count(*) FROM receitas WHERE confeitaria_id = @cid) receitas');
  $cont = array_map('intval', $cont);
  return [
    'periodo' => ['de' => $de, 'ate' => $ate],
    'cards' => [
      'faturamento_dia' => $dia['faturamento'], 'faturamento_semana' => $semana['faturamento'], 'faturamento_mes' => $mes['faturamento'],
      'faturamento_periodo' => $per['faturamento'], 'pedidos' => $per['pedidos'], 'ticket_medio' => $per['ticket_medio'],
      'custos_variaveis' => $per['custos_variaveis'], 'margem_contribuicao' => $res['margem_contribuicao'], 'margem_percentual' => $res['margem_percentual'],
      'lucro_estimado' => $res['resultado_final'], 'resultado_estimado' => $res['estimado'],
      'despesas_pendentes' => n($pend['v']), 'qtd_despesas_pendentes' => (int)$pend['q'],
      'produtos_prontos' => n($est['prontos']), 'itens_estoque' => (int)$est['itens_estoque'], 'valor_estoque' => m2($est['valor_estoque']),
      'pedidos_abertos' => $per['pedidos_abertos'], 'valor_aberto' => $per['valor_aberto'],
    ],
    'resultado' => $res,
    'vencendo' => $venc,
    'mais_vendidos' => array_slice(rankingProdutos($de, $ate), 0, 8),
    'serie_periodo' => serieVendas($de, $ate, $passo), 'passo' => $passo,
    'serie_semanal' => serieVendas(inicioSemana(addDias($hoje, -7 * 11)), $hoje, 'week'),
    'serie_mensal' => serieVendas(inicioMes(addDias(inicioMes($hoje), -330)), $hoje, 'month'),
    'despesas_categoria' => despesasPorCategoria($de, $ate),
    'vazio' => $cont['pedidos'] + $cont['entradas'] + $cont['despesas'] === 0,
    'primeiros_passos' => $cont,
  ];
});

// ===================================================================== FINANCEIRO
Rotas::get('/financeiro/fluxo', function () { [$de, $ate] = periodo(); return fluxoCaixa($de, $ate); });
Rotas::get('/financeiro/resultado', function () { [$de, $ate] = periodo(); return resultado($de, $ate); });
Rotas::get('/financeiro/orcamento', function () {
  $itens = Db::todos(
    "SELECT o.*, COALESCE((SELECT sum(valor) FROM despesas d WHERE d.orcamento_item_id = o.id AND d.status = 'pago'),0) pago,
            COALESCE((SELECT sum(valor) FROM despesas d WHERE d.orcamento_item_id = o.id AND d.status IN ('pendente','atrasado')),0) comprometido
       FROM orcamento_itens o WHERE o.confeitaria_id = @cid ORDER BY o.ordem, o.descricao");
  $planejado = array_reduce($itens, fn($s, $i) => d_add($s, $i['valor_planejado']), '0');
  $pago = array_reduce($itens, fn($s, $i) => d_add($s, $i['pago']), '0');
  $comp = array_reduce($itens, fn($s, $i) => d_add($s, $i['comprometido']), '0');
  return ['itens' => $itens, 'planejado' => (float)$planejado, 'pago' => (float)$pago, 'comprometido' => (float)$comp, 'saldo' => m2(d_sub(d_sub($planejado, $pago), $comp))];
});

// ===================================================================== ALERTAS / MARGENS / METAS
Rotas::get('/alertas', fn() => alertas(Ctx::$papel));
Rotas::get('/alertas/margens', fn() => margensProdutos());
Rotas::get('/metas-progresso', fn() => progressoMetas());

// ===================================================================== RELATÓRIOS
Rotas::get('/relatorios', function () {
  $p = [];
  $w = 'r.confeitaria_id = @cid';
  if (Req::q('tipo') !== null) { $p['t'] = Req::q('tipo'); $w .= ' AND r.tipo = :t'; }
  return Db::todos(
    "SELECT r.id, r.tipo, r.periodo_inicio, r.periodo_fim, r.automatico, r.gerado_em, u.nome gerado_por_nome, r.faturamento, r.pedidos
       FROM relatorios r LEFT JOIN usuarios u ON u.id = r.gerado_por WHERE $w ORDER BY r.periodo_fim DESC, r.gerado_em DESC LIMIT 200", $p);
});

Rotas::get('/relatorios/previa', function () {
  $tipo = in_array(Req::q('tipo'), ['semanal', 'mensal', 'personalizado'], true) ? Req::q('tipo') : 'personalizado';
  [$de, $ate] = periodo();
  return gerarDadosRelatorio($tipo, $de, $ate);
});

Rotas::get('/relatorios/{id}', function ($a) {
  $r = Db::um('SELECT * FROM relatorios WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  if (!$r) erro(404, 'Relatório não encontrado.');
  return $r;
});

function salvarRelatorio(string $tipo, string $de, string $ate, ?string $usuarioId, bool $automatico): string {
  $dados = gerarDadosRelatorio($tipo, $de, $ate);
  if ($tipo !== 'personalizado') {
    Db::exec('DELETE FROM relatorios WHERE confeitaria_id = @cid AND tipo = :t AND periodo_inicio = :de AND periodo_fim = :ate', ['t' => $tipo, 'de' => $de, 'ate' => $ate]);
  }
  return Db::inserir('relatorios', [
    'tipo' => $tipo, 'periodo_inicio' => $de, 'periodo_fim' => $ate, 'dados' => json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION),
    'faturamento' => $dados['resumo']['faturamento']['atual'], 'pedidos' => $dados['resumo']['pedidos']['atual'],
    'automatico' => $automatico, 'gerado_por' => $usuarioId,
  ]);
}

/** Período padrão: semanal termina no dia de fechamento; mensal = mês civil anterior. */
function periodoPadrao(string $tipo, int $diaFechamento, ?string $hoje = null): array {
  $hoje ??= hojeSP();
  if ($tipo === 'semanal') { $fim = fimSemanaFechada($hoje, $diaFechamento); return [addDias($fim, -6), $fim]; }
  $ref = addDias(inicioMes($hoje), -1);
  return [inicioMes($ref), fimMes($ref)];
}

Rotas::post('/relatorios', function () {
  exigirPapel(...EQUIPE);
  $d = validar(['tipo' => ['enum', 'valores' => ['semanal', 'mensal', 'personalizado']], 'de' => ['data', 'opcional' => true], 'ate' => ['data', 'opcional' => true]], Req::$corpo);
  $de = $d['de'] ?? null; $ate = $d['ate'] ?? null;
  if (!$de || !$ate) {
    if ($d['tipo'] === 'personalizado') erro(400, 'Informe o período do relatório.');
    [$de, $ate] = periodoPadrao($d['tipo'], (int)configConfeitaria()['dia_fechamento_semanal']);
  }
  if ($ate < $de) erro(400, 'A data final deve ser igual ou posterior à inicial.');
  criado();
  return ['id' => salvarRelatorio($d['tipo'], $de, $ate, Ctx::$uid, false)];
});

Rotas::del('/relatorios/{id}', function ($a) {
  exigirPapel('admin');
  Db::exec('DELETE FROM relatorios WHERE id = :id AND confeitaria_id = @cid', ['id' => $a['id']]);
  return ['ok' => true];
});

// ===================================================================== CONFIGURAÇÕES DA CONFEITARIA
Rotas::get('/configuracoes', fn() => configConfeitaria());

Rotas::put('/configuracoes', function () {
  exigirPapel('admin');
  $d = validar([
    'nome' => ['texto', 'max' => 120],
    'slogan' => ['textoOpc', 'max' => 255],
    'cor_primaria' => ['texto', 'max' => 7],
    'logo_url' => URLO(), 'whatsapp' => ['textoOpc', 'max' => 40], 'instagram' => ['textoOpc', 'max' => 80],
    'saldo_inicial' => ['numero', 'max' => 1e10, 'min' => -1e10],
    'meta_margem_contribuicao' => PERC, 'taxa_plataforma_padrao' => PERC, 'taxa_pagamento_padrao' => PERC, 'imposto_percentual' => PERC,
    'dia_fechamento_semanal' => ['inteiro', 'min' => 0, 'max' => 6],
    'relatorio_automatico' => ['bool'],
    'dias_alerta_validade' => ['inteiro', 'min' => 0, 'max' => 120],
    'onboarding_etapa' => ['inteiro', 'min' => 0, 'max' => 20],
    'onboarding_concluido' => ['bool'],
  ], Req::$corpo, true);
  if (isset($d['cor_primaria']) && !preg_match('/^#[0-9a-fA-F]{6}$/', $d['cor_primaria'])) erro(400, 'Dados inválidos. cor_primaria: cor inválida', ['cor_primaria: cor inválida']);
  if ($d) {
    $sets = []; $vals = [];
    foreach ($d as $k => $v) { $sets[] = ident($k) . ' = :' . $k; $vals[$k] = $v; }
    Db::exec('UPDATE confeitarias SET ' . implode(', ', $sets) . ' WHERE id = @cid', $vals);
  }
  return configConfeitaria();
});

/** Remove todos os registros marcados como exemplo (fichas técnicas e ingredientes ilustrativos). */
Rotas::post('/configuracoes/remover-exemplos', function () {
  exigirPapel('admin');
  Db::exec('UPDATE produtos p JOIN receitas r ON r.id = p.receita_id SET p.receita_id = NULL
             WHERE p.confeitaria_id = @cid AND r.exemplo = 1 AND NOT EXISTS (SELECT 1 FROM producoes pr WHERE pr.receita_id = r.id)');
  $rec = Db::exec('DELETE FROM receitas WHERE confeitaria_id = @cid AND exemplo = 1 AND NOT EXISTS (SELECT 1 FROM producoes p WHERE p.receita_id = receitas.id)');
  $ing = Db::exec('DELETE FROM ingredientes WHERE confeitaria_id = @cid AND exemplo = 1
                    AND NOT EXISTS (SELECT 1 FROM itens_receita ir WHERE ir.ingrediente_id = ingredientes.id)
                    AND NOT EXISTS (SELECT 1 FROM itens_compra ic WHERE ic.ingrediente_id = ingredientes.id)');
  return ['receitas' => $rec, 'ingredientes' => $ing];
});

// ===================================================================== ESCOLA
Rotas::get('/escola', fn() => array_map(function ($a) {
  $a['concluida'] = (bool)$a['concluida'];
  $a['checklist_marcado'] ??= [];
  return $a;
}, Db::todos(
  'SELECT a.*, COALESCE(p.concluida, 0) concluida, p.checklist_marcado, p.anotacoes, p.concluida_em
     FROM aulas a LEFT JOIN progresso_aulas p ON p.aula_id = a.id AND p.usuario_id = @uid ORDER BY a.modulo, a.ordem')));

Rotas::put('/escola/{id}', function ($a) {
  $d = validar([
    'concluida' => ['bool', 'opcional' => true],
    'checklist_marcado' => ['lista', 'opcional' => true],
    'anotacoes' => ['textoOpc', 'opcional' => true],
  ], Req::$corpo);
  if (isset($d['checklist_marcado'])) {
    foreach ($d['checklist_marcado'] as $i) if (!is_int($i)) erro(400, 'Dados inválidos. checklist_marcado: lista inválida', ['checklist_marcado: lista inválida']);
  }
  if (!Db::valor('SELECT 1 FROM aulas WHERE id = :id', ['id' => $a['id']])) erro(404, 'Aula não encontrada.');
  $atual = Db::um('SELECT * FROM progresso_aulas WHERE usuario_id = @uid AND aula_id = :a FOR UPDATE', ['a' => $a['id']]);
  $conc = $d['concluida'] ?? null;
  if (!$atual) {
    Db::inserir('progresso_aulas', [
      'usuario_id' => Ctx::$uid, 'aula_id' => $a['id'], 'concluida' => (bool)$conc,
      'checklist_marcado' => json_encode($d['checklist_marcado'] ?? []), 'anotacoes' => $d['anotacoes'] ?? null,
      'concluida_em' => $conc ? agoraUTC() : null, 'updated_at' => agoraUTC(),
    ]);
  } else {
    $up = ['updated_at' => agoraUTC()];
    if ($conc !== null) {
      $up['concluida'] = $conc;
      if ($conc && !$atual['concluida']) $up['concluida_em'] = agoraUTC();
      if (!$conc) $up['concluida_em'] = null;
    }
    if (isset($d['checklist_marcado'])) $up['checklist_marcado'] = json_encode($d['checklist_marcado']);
    if (array_key_exists('anotacoes', $d)) $up['anotacoes'] = $d['anotacoes'];
    Db::atualizar('progresso_aulas', $atual['id'], $up);
  }
  return ['ok' => true];
});

// ===================================================================== ARQUIVOS (fotos e comprovantes)
const TIPOS_ARQUIVO = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'application/pdf' => 'pdf'];
function pastaUploads(): string { return getenv('VDC_UPLOADS') ?: RAIZ_APP . '/uploads'; }

Rotas::post('/arquivos', function () {
  exigirPapel(...EQUIPE);
  $f = $_FILES['arquivo'] ?? null;
  if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) erro(400, 'Nenhum arquivo enviado.');
  if (in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $f['size'] > 5 * 1024 * 1024) erro(400, 'Arquivo muito grande (máximo 5 MB).');
  if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) erro(400, 'Falha no envio do arquivo.');
  // O tipo é detectado pelo conteúdo, não pelo nome enviado
  $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: '';
  $ext = TIPOS_ARQUIVO[$mime] ?? erro(400, 'Formato não permitido. Envie JPG, PNG, WEBP ou PDF.');
  $dir = pastaUploads() . '/' . Ctx::$cid;
  if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) erro(500, 'Não foi possível salvar o arquivo.');
  $nome = uuid() . '.' . $ext;
  if (!move_uploaded_file($f['tmp_name'], "$dir/$nome")) erro(500, 'Não foi possível salvar o arquivo.');
  criado();
  return ['url' => baseApi() . '/arquivos/' . Ctx::$cid . '/' . $nome];
});

// Só serve arquivos da própria confeitaria (comprovantes podem conter dados sensíveis)
Rotas::get('/arquivos/{cid}/{nome}', function ($a) {
  if ($a['cid'] !== Ctx::$cid) erro(403, 'Acesso negado.');
  if (!preg_match('/^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/', $a['nome'], $m)) erro(404, 'Arquivo não encontrado.');
  $arq = pastaUploads() . '/' . Ctx::$cid . '/' . $a['nome'];
  if (!is_file($arq)) erro(404, 'Arquivo não encontrado.');
  return new RespostaArquivo($arq, array_search($m[1], TIPOS_ARQUIVO, true) ?: 'application/octet-stream');
});

final class RespostaArquivo {
  public function __construct(public string $caminho, public string $mime, public ?string $nomeDownload = null) {}
}
