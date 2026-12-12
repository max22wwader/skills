<?php
/**
 * IA DE ATENDIMENTO — responde clientes no chat da loja usando SOMENTE dados reais do sistema
 * (o modelo consulta produtos, preços, cardápio, pedidos e horários por ferramentas de leitura).
 * Canais: chat do site (integrado). WhatsApp e Instagram dependem de credenciais oficiais da Meta (não configuradas).
 *
 * Modos: aprovacao (padrão) | hibrido | automatico. Em todos, antes de enviar, a auditora confere a resposta
 * (preços citados existem nos dados consultados, nenhuma promessa financeira). Reclamação grave, reembolso,
 * negociação e compromisso financeiro vão sempre para uma pessoa.
 */
declare(strict_types=1);

const IA_ATEND_SENSIVEIS = [
  'reclamacao_grave' => ['péssim', 'pessim', 'horrível', 'horrivel', 'absurdo', 'nunca mais', 'procon', 'processo', 'advogad', 'intoxica', 'passei mal', 'cabelo', 'barata', 'estragad', 'mofad', 'vergonha'],
  'reembolso' => ['reembolso', 'estorno', 'devolu', 'dinheiro de volta', 'cancelar e receber', 'ressarc'],
  'negociacao' => ['desconto', 'negociar', 'mais barato', 'abaixar', 'parcel', 'fiado', 'pagar depois', 'preço especial', 'preco especial', 'atacado'],
  'financeiro' => ['pagamento', 'boleto', 'nota fiscal', 'cobrança', 'cobranca', 'cobraram', 'pix errado', 'paguei'],
];
const IA_ATEND_AUTORIZADAS = ['duvida_produto', 'preco', 'disponibilidade', 'status_pedido', 'informacoes_loja', 'saudacao'];

function iaAtendClassificarRegras(string $texto): ?string {
  $t = mb_strtolower($texto);
  foreach (IA_ATEND_SENSIVEIS as $cat => $palavras) foreach ($palavras as $p) if (str_contains($t, $p)) return $cat;
  return null;
}

/** Ferramentas de LEITURA que a IA de atendimento pode usar (limitadas à confeitaria e ao cliente da conversa). */
function iaAtendFerramentas(string $cid, array $at, array &$dadosUsados): array {
  $registrar = function (string $nome, mixed $saida) use (&$dadosUsados) { $dadosUsados[] = ['ferramenta' => $nome, 'saida' => $saida]; return $saida; };
  $pode = fn(string $p) => iaPode($cid, 'atendimento', $p);
  return [
    'buscar_produtos' => ['descricao' => 'Procura produtos ATIVOS da confeitaria pelo nome ou descrição. Retorna nome, preço de venda, preço promocional, descrição, peso/tamanho, disponibilidade, validade e conservação. Use "" para listar todos.',
      'parametros' => ['termo' => ['string', 'palavra para procurar no nome/descrição; vazio lista todos']],
      'executar' => function (array $e) use ($registrar, $pode) {
        if (!$pode('consultar_produtos')) throw new RuntimeException('Sem permissão para consultar produtos.');
        $t = '%' . mb_substr(trim((string)($e['termo'] ?? '')), 0, 60) . '%';
        return $registrar('buscar_produtos', Db::todos("SELECT nome, preco_venda, preco_promocional, descricao, peso, tamanho, disponibilidade, validade_descricao, conservacao, opcoes_personalizacao, tempo_producao_min
          FROM produtos WHERE confeitaria_id = @cid AND status = 'ativo' AND (nome LIKE :t OR descricao LIKE :t2) ORDER BY ordem, nome LIMIT 25", ['t' => $t, 't2' => $t]));
      }],
    'cardapio_de_hoje' => ['descricao' => 'Cardápio do dia de hoje (produtos à venda hoje, preço especial e quantidade disponível).',
      'parametros' => [],
      'executar' => function () use ($registrar, $pode) {
        if (!$pode('consultar_produtos')) throw new RuntimeException('Sem permissão.');
        return $registrar('cardapio_de_hoje', Db::todos("SELECT p.nome, COALESCE(c.preco_especial, p.preco_promocional, p.preco_venda) preco, c.quantidade_disponivel, c.especial
          FROM cardapio_dia c JOIN produtos p ON p.id = c.produto_id WHERE c.confeitaria_id = @cid AND c.data = :d ORDER BY c.ordem", ['d' => hojeSP()]));
      }],
    'pedidos_do_cliente' => ['descricao' => 'Pedidos recentes DO CLIENTE desta conversa (número, data, status, total, itens). Não acessa pedidos de outras pessoas.',
      'parametros' => [],
      'executar' => function () use ($registrar, $pode, $at) {
        if (!$pode('consultar_pedidos')) throw new RuntimeException('Sem permissão para consultar pedidos.');
        $ps = Db::todos("SELECT id, numero, data, horario, status, total, entrega, pago FROM pedidos WHERE confeitaria_id = @cid AND cliente_id = :c ORDER BY data DESC, numero DESC LIMIT 5", ['c' => $at['cliente_id']]);
        foreach ($ps as &$p) { $p['itens'] = Db::todos('SELECT pr.nome, i.quantidade, i.preco_unitario FROM itens_pedido i JOIN produtos pr ON pr.id = i.produto_id WHERE i.pedido_id = :p', ['p' => $p['id']]); unset($p['id']); }
        return $registrar('pedidos_do_cliente', $ps);
      }],
    'informacoes_da_loja' => ['descricao' => 'Dados da confeitaria: nome, horários de funcionamento, regiões e taxas de entrega, pedido mínimo e prazo, link da loja online.',
      'parametros' => [],
      'executar' => function () use ($registrar) {
        $c = Db::um('SELECT nome, slug, loja_ativa FROM confeitarias WHERE id = @cid');
        $dias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
        $h = array_map(fn($x) => ['dia' => $dias[(int)$x['dia_semana']] ?? $x['dia_semana']] + $x, Db::todos('SELECT * FROM horarios_funcionamento WHERE confeitaria_id = @cid ORDER BY dia_semana'));
        foreach ($h as &$x) unset($x['id'], $x['confeitaria_id'], $x['dia_semana']);
        return $registrar('informacoes_da_loja', ['nome' => $c['nome'], 'loja_online_ativa' => (bool)$c['loja_ativa'], 'link_loja' => '/loja/' . $c['slug'], 'horarios' => $h,
          'entrega' => Db::todos('SELECT nome, bairros, taxa, prazo_min, pedido_minimo FROM regioes_entrega WHERE confeitaria_id = @cid AND ativo = 1')]);
      }],
  ];
}

/** Conferência da auditora antes de qualquer envio: só preços que apareceram nos dados consultados; nenhuma promessa financeira. */
function iaAuditarRespostaAtendimento(string $resposta, array $dadosUsados): array {
  $problemas = [];
  $valoresConhecidos = [];
  array_walk_recursive($dadosUsados, function ($v, $k) use (&$valoresConhecidos) { if (is_numeric($v)) $valoresConhecidos[] = round((float)$v, 2); });
  if (preg_match_all('/R\$\s*([\d.]+(?:,\d{1,2})?)/u', $resposta, $mm)) {
    foreach ($mm[1] as $txt) {
      $v = round((float)str_replace(',', '.', str_replace('.', '', $txt)), 2);
      $ok = false;
      foreach ($valoresConhecidos as $k) if (abs($k - $v) < 0.005) { $ok = true; break; }
      if (!$ok) $problemas[] = "valor R\$ $txt não consta nos dados consultados do sistema";
    }
  }
  $t = mb_strtolower($resposta);
  foreach (['reembols', 'estorn', 'desconto de', 'garanto', 'prometo', 'grátis', 'gratis', 'de graça', 'sem custo'] as $p)
    if (str_contains($t, $p)) $problemas[] = "compromisso financeiro (\"$p\") não autorizado para a IA";
  if (mb_strlen($resposta) < 2) $problemas[] = 'resposta vazia';
  return ['aprovada' => !$problemas, 'problemas' => $problemas];
}

function iaAtendEnviar(string $atendimentoId, string $texto): void {
  Db::inserir('mensagens_atendimento', ['atendimento_id' => $atendimentoId, 'autor_tipo' => 'sistema', 'texto' => "Assistente virtual: $texto", 'lida_equipe' => true]);
  Db::exec('UPDATE atendimentos SET ultima_mensagem_em = CURRENT_TIMESTAMP(6) WHERE id = :id AND confeitaria_id = @cid', ['id' => $atendimentoId]);
}

/** Tarefa "responder": uma mensagem nova de cliente. */
function iaAtendTarefaResponder(array $t, array $d): array {
  $cid = $d['confeitaria'];
  $msg = Db::um('SELECT m.*, a.cliente_id, a.assunto, a.ia_status, a.status at_status FROM mensagens_atendimento m JOIN atendimentos a ON a.id = m.atendimento_id WHERE m.id = :id AND m.confeitaria_id = @cid', ['id' => $d['mensagem_id']]);
  if (!$msg) return ['status' => 'cancelada', 'resumo' => 'Mensagem não encontrada.'];
  if ($msg['ia_status'] === 'humano') return ['status' => 'cancelada', 'resumo' => 'Conversa com atendimento humano: a IA não responde.'];
  $cfg = iaConfig($cid, 'atendimento');
  $rid = uuid();
  $novo = function (array $campos) use ($rid, $cid, $msg) {
    Db::exec('INSERT INTO ia_rascunhos_atendimento (id, confeitaria_id, atendimento_id, mensagem_id, texto, classificacao, status, motivo, auditoria, dados_usados) VALUES (:id,:c,:a,:m,:t,:cl,:s,:mo,:au,:du)',
      ['id' => $rid, 'c' => $cid, 'a' => $msg['atendimento_id'], 'm' => $msg['id'], 't' => $campos['texto'] ?? null, 'cl' => $campos['classificacao'] ?? null, 's' => $campos['status'],
       'mo' => $campos['motivo'] ?? null, 'au' => isset($campos['auditoria']) ? json_encode($campos['auditoria'], JSON_UNESCAPED_UNICODE) : null, 'du' => isset($campos['dados']) ? json_encode($campos['dados'], JSON_UNESCAPED_UNICODE) : null]);
  };
  $escalar = function (string $categoria, string $motivo) use ($cid, $msg, $novo, $cfg, $t) {
    Db::exec("UPDATE atendimentos SET ia_status = 'humano' WHERE id = :id AND confeitaria_id = @cid", ['id' => $msg['atendimento_id']]);
    $novo(['status' => 'escalado', 'classificacao' => $categoria, 'motivo' => $motivo]);
    if ($cfg['modo'] !== 'aprovacao' && iaPode($cid, 'atendimento', 'enviar_respostas'))
      iaAtendEnviar($msg['atendimento_id'], 'Recebemos sua mensagem e uma pessoa da nossa equipe vai responder em breve. Obrigado pela paciência!');
    iaMsg($cid, 'atendimento', 'admin', 'alerta', "Atendimento encaminhado para uma pessoa ($categoria): $motivo", ['atendimento_id' => $msg['atendimento_id']], $t['id']);
    iaLog($cid, 'atendimento', 'encaminhado_humano', "Categoria: $categoria. $motivo", $t['id'], true);
    return ['status' => 'concluida', 'resumo' => "Encaminhado ao atendimento humano ($categoria)."];
  };

  // 1) Assuntos sensíveis: sempre para uma pessoa (regra fixa, antes de qualquer IA)
  if ($cat = iaAtendClassificarRegras((string)$msg['texto'])) return $escalar($cat, 'A mensagem trata de um assunto que só uma pessoa pode resolver.');
  if (!iaPode($cid, 'atendimento', 'preparar_respostas')) return ['status' => 'cancelada', 'resumo' => 'Permissão "preparar respostas" desligada.'];
  if (!IA::configurada()) { iaLog($cid, 'atendimento', 'sem_ia', 'Mensagem de cliente sem resposta automática: ' . IA::situacao()['mensagem'], $t['id']); return ['status' => 'falhou', 'resumo' => IA::situacao()['mensagem']]; }

  // 2) Resposta com dados reais (o modelo só vê o que as ferramentas devolvem)
  $historico = Db::todos('SELECT autor_tipo, texto FROM mensagens_atendimento WHERE atendimento_id = :a ORDER BY created_at DESC LIMIT 12', ['a' => $msg['atendimento_id']]);
  $conversa = implode("\n", array_map(fn($m) => strtoupper($m['autor_tipo']) . ': ' . $m['texto'], array_reverse($historico)));
  $cliente = Db::um('SELECT nome FROM clientes WHERE id = :c AND confeitaria_id = @cid', ['c' => $msg['cliente_id']]);
  $dados = [];
  $system = "Você é a assistente virtual de atendimento de uma confeitaria artesanal brasileira, no chat da loja online. Fale em português do Brasil, com educação, simpatia e naturalidade, em mensagens curtas (até 4 frases).
REGRAS OBRIGATÓRIAS:
- Use SOMENTE informações obtidas pelas ferramentas. Para qualquer pergunta sobre produtos, preços, cardápio, pedidos, horários ou entrega, consulte a ferramenta antes de responder.
- Nunca invente produtos, preços, prazos, disponibilidade, promoções ou políticas. Se a informação não estiver nos dados, diga que vai verificar com a equipe.
- Nunca ofereça desconto, reembolso, estorno, brinde ou condição especial, e nunca confirme pagamento: isso é com a equipe.
- Para fazer um pedido, oriente o cliente a usar a loja online (link das informações da loja) ou diga que a equipe vai confirmar.
- Preços sempre no formato R\$ 0,00, exatamente como nos dados.
FORMATO DA RESPOSTA FINAL: somente um objeto JSON, sem texto fora dele:
{\"resposta\": \"texto para o cliente\", \"categoria\": \"saudacao|duvida_produto|preco|disponibilidade|status_pedido|informacoes_loja|pedido_novo|reclamacao|outro\", \"precisa_humano\": true|false, \"motivo\": \"por que precisa de uma pessoa, se precisar\"}";
  try {
    $r = IA::comFerramentas($system, "Cliente: " . ($cliente['nome'] ?? 'cliente') . "\nAssunto do atendimento: {$msg['assunto']}\nConversa (mais recente por último):\n$conversa\n\nResponda à última mensagem do cliente.",
      iaAtendFerramentas($cid, ['cliente_id' => $msg['cliente_id']], $dados), $cid, 'atendimento', $t['id'], 'low', 6);
  } catch (IAOrcamentoEsgotado|IAErro $e) {
    iaLog($cid, 'atendimento', 'erro_ia', $e->getMessage(), $t['id']);
    return ['status' => 'falhou', 'resumo' => $e->getMessage()];
  }
  $j = json_decode(trim(preg_replace('/^```(json)?|```$/m', '', $r['texto'])), true);
  if (!is_array($j) || !is_string($j['resposta'] ?? null)) return $escalar('outro', 'A IA não produziu uma resposta no formato esperado.');
  $categoria = (string)($j['categoria'] ?? 'outro');
  if (!empty($j['precisa_humano']) || in_array($categoria, ['reclamacao'], true)) return $escalar($categoria, (string)($j['motivo'] ?? 'A IA indicou que precisa de uma pessoa.'));

  // 3) Auditora confere ANTES de qualquer envio
  $aud = iaAuditarRespostaAtendimento($j['resposta'], $dados);
  iaLog($cid, 'auditora', $aud['aprovada'] ? 'resposta_aprovada' : 'resposta_bloqueada', $aud['aprovada'] ? 'Resposta de atendimento conferida com os dados do sistema.' : implode('; ', $aud['problemas']), $t['id'], true);
  if (!$aud['aprovada']) {
    $novo(['status' => 'bloqueado', 'texto' => $j['resposta'], 'classificacao' => $categoria, 'motivo' => 'Bloqueada pela auditora: ' . implode('; ', $aud['problemas']), 'auditoria' => $aud, 'dados' => $dados]);
    iaMsg($cid, 'auditora', 'gerente', 'alerta', 'Resposta automática bloqueada: ' . implode('; ', $aud['problemas']), null, $t['id']);
    return ['status' => 'concluida', 'resumo' => 'Resposta bloqueada pela auditora; ficou para a equipe revisar.'];
  }

  // 4) Envio conforme o modo
  $auto = iaPode($cid, 'atendimento', 'enviar_respostas') && ($cfg['modo'] === 'automatico' || ($cfg['modo'] === 'hibrido' && in_array($categoria, IA_ATEND_AUTORIZADAS, true)));
  if ($auto) {
    iaAtendEnviar($msg['atendimento_id'], $j['resposta']);
    $novo(['status' => 'enviado', 'texto' => $j['resposta'], 'classificacao' => $categoria, 'auditoria' => $aud, 'dados' => $dados]);
    iaLog($cid, 'atendimento', 'resposta_enviada', "Categoria: $categoria (modo {$cfg['modo']}).", $t['id'], true);
    return ['status' => 'concluida', 'resumo' => "Resposta enviada automaticamente ($categoria)."];
  }
  $novo(['status' => 'pendente', 'texto' => $j['resposta'], 'classificacao' => $categoria, 'auditoria' => $aud, 'dados' => $dados]);
  iaLog($cid, 'atendimento', 'rascunho', "Resposta preparada para aprovação da equipe ($categoria).", $t['id']);
  return ['status' => 'concluida', 'resumo' => "Resposta preparada aguardando aprovação da equipe ($categoria)."];
}

/** Novas mensagens de clientes viram tarefas (chamado a cada ciclo do serviço de IA). */
function iaAtendBuscarNovas(string $cid): int {
  $cfg = iaConfig($cid, 'atendimento');
  if (!$cfg['ativo']) return 0;
  $desde = (string)(Db::valor("SELECT valor FROM sistema WHERE chave = :k", ['k' => 'ia_atend_desde_' . substr($cid, 0, 36)]) ?? '');
  if ($desde === '') { $desde = gmdate('Y-m-d H:i:s'); Db::exec('INSERT INTO sistema (chave, valor) VALUES (:k, :v) ON DUPLICATE KEY UPDATE valor = valor', ['k' => 'ia_atend_desde_' . substr($cid, 0, 36), 'v' => $desde]); }
  $novas = Db::todos("SELECT m.id, m.texto FROM mensagens_atendimento m JOIN atendimentos a ON a.id = m.atendimento_id
      WHERE m.confeitaria_id = @cid AND m.autor_tipo = 'cliente' AND m.created_at >= :d AND a.status = 'aberto' AND COALESCE(a.ia_status,'') <> 'humano'
        AND NOT EXISTS (SELECT 1 FROM ia_rascunhos_atendimento r WHERE r.mensagem_id = m.id)
        AND NOT EXISTS (SELECT 1 FROM ia_tarefas t WHERE t.agente = 'atendimento' AND t.tipo = 'responder' AND t.dados LIKE CONCAT('%', m.id, '%'))
        AND NOT EXISTS (SELECT 1 FROM mensagens_atendimento r2 WHERE r2.atendimento_id = m.atendimento_id AND r2.created_at > m.created_at AND (r2.autor_tipo = 'equipe' OR (r2.autor_tipo = 'sistema' AND r2.texto LIKE 'Assistente virtual:%')))
      ORDER BY m.created_at LIMIT 20", ['d' => $desde]);
  foreach ($novas as $n) iaTarefa($cid, 'atendimento', 'responder', 'Responder cliente: ' . mb_substr($n['texto'], 0, 80), ['mensagem_id' => $n['id']], 'agendada', 1);
  return count($novas);
}
