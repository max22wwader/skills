<?php
/**
 * Central de Inteligência Artificial — definição da equipe, permissões, fila de tarefas, comunicação e registros.
 *
 * Regras fixas (não configuráveis, nem pelo administrador, nem pelas IAs):
 *  - nenhuma IA tem ferramenta para pagar, transferir, excluir dados, alterar permissões ou publicar código;
 *  - toda ação fica registrada em ia_atividades;
 *  - nenhum trabalho é aprovado pelo próprio autor (a auditora revisa as demais; a gerente revisa a auditora);
 *  - uma IA só recebe tarefas dos tipos da sua responsabilidade.
 */
declare(strict_types=1);

require_once __DIR__ . '/provedor.php';

const IA_PLATAFORMA = '*';
const IA_PROIBICOES = [
  'Excluir dados importantes', 'Realizar pagamentos, transferências ou contratações', 'Alterar permissões administrativas',
  'Modificar o próprio sistema de segurança', 'Ignorar limites de autorização', 'Publicar alterações de código sem validação e aprovação',
];

/** A equipe. escopo: confeitaria (dados de cada loja) ou plataforma (o sistema inteiro). */
function iaEquipe(): array {
  static $e = null;
  if ($e !== null) return $e;
  $e = [
    'gerente' => ['nome' => 'Gerente Geral', 'titulo' => 'Diretora do sistema', 'escopo' => 'confeitaria', 'cor' => '#7C5CFC',
      'funcao' => 'Coordena a equipe: interpreta comandos do administrador, distribui tarefas, define prioridades, acompanha prazos, encaminha ocorrências, resolve conflitos entre recomendações e informa o administrador.',
      'tipos' => ['comando', 'supervisao', 'ocorrencia', 'consolidar', 'revisar'],
      'permissoes' => [
        'delegar_tarefas' => ['Distribuir tarefas às outras IAs', true, false],
        'interpretar_comandos' => ['Interpretar comandos em linguagem natural (usa o modelo de IA)', true, false],
        'informar_administrador' => ['Enviar alertas e relatórios ao administrador', true, false],
      ]],
    'testes' => ['nome' => 'IA de Testes e Qualidade', 'titulo' => 'Qualidade', 'escopo' => 'plataforma', 'cor' => '#2E86DE',
      'funcao' => 'Testa o sistema num ambiente separado da produção (banco de testes próprio): páginas, arquivos da interface, cadastros, alterações, cálculos, permissões, formulários, APIs e módulos. Relata falhas à gerente.',
      'tipos' => ['suite_completa', 'reteste'],
      'permissoes' => [
        'ambiente_teste' => ['Criar e apagar o banco de TESTES (nunca o de produção)', true, true],
        'executar_testes' => ['Executar a bateria de testes automáticos', true, false],
        'reportar' => ['Relatar falhas à gerente', true, false],
      ]],
    'atendimento' => ['nome' => 'IA de Atendimento', 'titulo' => 'Atendimento ao cliente', 'escopo' => 'confeitaria', 'cor' => '#E07A5F',
      'funcao' => 'Responde clientes no chat da loja com dados reais do sistema (produtos, preços, cardápio do dia, pedidos, horários). Encaminha reclamações graves, reembolsos, negociações e compromissos financeiros ao administrador.',
      'tipos' => ['responder'],
      'modos' => ['aprovacao' => 'Com aprovação humana: a IA prepara a resposta e a equipe aprova', 'hibrido' => 'Híbrido: dúvidas simples automáticas, o restante com aprovação', 'automatico' => 'Automático para assuntos autorizados (sempre com conferência da auditora)'],
      'permissoes' => [
        'consultar_produtos' => ['Consultar produtos, preços e cardápio do dia', true, false],
        'consultar_pedidos' => ['Consultar pedidos do próprio cliente', true, false],
        'preparar_respostas' => ['Preparar respostas (rascunhos)', true, false],
        'enviar_respostas' => ['Enviar respostas automaticamente (conforme o modo)', true, true],
        'encaminhar_humano' => ['Encaminhar conversas ao atendimento humano', true, true],
      ]],
    'financeira' => ['nome' => 'IA Financeira', 'titulo' => 'Gestão de gastos', 'escopo' => 'confeitaria', 'cor' => '#2A9D8F',
      'funcao' => 'Analisa entradas, saídas, compras, fornecedores, margens, custos de produção e desperdícios; classifica gastos, prevê o caixa e recomenda a distribuição do orçamento. Nunca paga nem movimenta dinheiro.',
      'tipos' => ['analise', 'reduzir_custos', 'classificar'],
      'permissoes' => [
        'ler_financeiro' => ['Ler dados financeiros, compras, estoque e pedidos', true, false],
        'gerar_relatorios' => ['Gerar relatórios diários, semanais e mensais', true, false],
        'sugerir_classificacao' => ['Sugerir a categoria de despesas', true, false],
        'aplicar_classificacao' => ['Aplicar a categoria sugerida sem perguntar (desligado = o administrador aprova cada uma)', false, true],
      ]],
    'manutencao' => ['nome' => 'IA de Manutenção', 'titulo' => 'Saúde e proteção do código', 'escopo' => 'plataforma', 'cor' => '#F2A541',
      'funcao' => 'Monitora 24 horas a disponibilidade, a API, o banco, os recursos, a lentidão e os erros do servidor e da interface; aponta vulnerabilidades de configuração; prepara correções e as valida no ambiente de testes antes de qualquer publicação.',
      'tipos' => ['monitorar', 'verificar_modulos', 'analisar_erro'],
      'permissoes' => [
        'monitorar' => ['Monitorar serviços, banco, recursos e erros', true, false],
        'analisar_logs' => ['Analisar erros registrados', true, false],
        'preparar_correcoes' => ['Preparar correções de código no ambiente de testes (usa o modelo de IA)', true, true],
      ]],
    'auditora' => ['nome' => 'IA Auditora', 'titulo' => 'Supervisão independente', 'escopo' => 'confeitaria', 'cor' => '#C0392B',
      'funcao' => 'Revisa o trabalho de todas as IAs: confere respostas automáticas contra os dados reais, refaz cálculos financeiros por outro caminho, avalia correções de código, confere testes e conflitos. Pode reprovar e bloquear.',
      'tipos' => ['revisar', 'auditoria_geral', 'revisar_respostas'],
      'permissoes' => [
        'revisar_trabalhos' => ['Revisar e aprovar/reprovar trabalhos das outras IAs', true, false],
        'bloquear_respostas' => ['Bloquear respostas automáticas com informação incorreta', true, true],
      ]],
  ];
  return $e;
}

function iaEscopo(string $agente, ?string $cid): string { return iaEquipe()[$agente]['escopo'] === 'plataforma' ? IA_PLATAFORMA : (string)$cid; }

/** Configuração efetiva do agente (padrões + o que o administrador definiu). */
function iaConfig(string $cid, string $agente): array {
  $def = iaEquipe()[$agente] ?? erro(404, 'IA desconhecida.');
  $escopo = iaEscopo($agente, $cid);
  $r = Db::um('SELECT * FROM ia_agentes WHERE confeitaria_id = :c AND agente = :a', ['c' => $escopo, 'a' => $agente]);
  $salvas = $r && $r['permissoes'] ? (is_array($r['permissoes']) ? $r['permissoes'] : (json_decode((string)$r['permissoes'], true) ?: [])) : [];
  $perms = [];
  foreach ($def['permissoes'] as $k => [$desc, $padrao, $escrita]) $perms[$k] = ['descricao' => $desc, 'ativa' => (bool)($salvas[$k] ?? $padrao), 'escrita' => $escrita];
  return [
    'agente' => $agente, 'escopo' => $escopo, 'ativo' => $r ? (bool)$r['ativo'] : true, 'limitado' => $r ? (bool)$r['limitado'] : false,
    'modo' => $r['modo'] ?? (isset($def['modos']) ? 'aprovacao' : null), 'modelo' => $r['modelo'] ?? null, 'esforco' => $r['esforco'] ?? null,
    'orcamento_mensal_usd' => $r['orcamento_mensal_usd'] ?? null, 'permissoes' => $perms,
    'ultima_atividade' => $r['ultima_atividade'] ?? null, 'ultimo_erro' => $r['ultimo_erro'] ?? null,
  ];
}

/** A IA pode fazer isto agora? Suspensa = nada; limitada = só leitura (permissões de escrita bloqueadas). */
function iaPode(string $cid, string $agente, string $perm): bool {
  $c = iaConfig($cid, $agente);
  if (!$c['ativo'] || !isset($c['permissoes'][$perm]) || !$c['permissoes'][$perm]['ativa']) return false;
  return !($c['limitado'] && $c['permissoes'][$perm]['escrita']);
}

function iaGarantirConfig(string $cid, string $agente): void {
  Db::exec('INSERT IGNORE INTO ia_agentes (confeitaria_id, agente) VALUES (:c, :a)', ['c' => iaEscopo($agente, $cid), 'a' => $agente]);
}

/** Registro de atividade (e de decisão) de um agente. */
function iaLog(string $cid, string $agente, string $acao, ?string $detalhes = null, ?string $tarefaId = null, bool $decisao = false): void {
  $esc = iaEscopo($agente, $cid);
  Db::exec('INSERT INTO ia_atividades (confeitaria_id, agente, acao, detalhes, decisao, tarefa_id) VALUES (:c,:a,:ac,:d,:de,:t)',
    ['c' => $esc, 'a' => $agente, 'ac' => mb_substr($acao, 0, 60), 'd' => $detalhes === null ? null : mb_substr($detalhes, 0, 4000), 'de' => $decisao, 't' => $tarefaId]);
  iaGarantirConfig($cid, $agente);
  Db::exec('UPDATE ia_agentes SET ultima_atividade = UTC_TIMESTAMP() WHERE confeitaria_id = :c AND agente = :a', ['c' => $esc, 'a' => $agente]);
}

/** Mensagem estruturada entre IAs (ou de uma IA para o administrador: para_agente = 'admin'). */
function iaMsg(string $cid, string $de, string $para, string $tipo, string $conteudo, mixed $dados = null, ?string $tarefaId = null): void {
  Db::exec('INSERT INTO ia_mensagens (confeitaria_id, de_agente, para_agente, tipo, conteudo, dados, tarefa_id) VALUES (:c,:de,:pa,:t,:co,:d,:ta)',
    ['c' => $cid, 'de' => $de, 'pa' => $para, 't' => $tipo, 'co' => mb_substr($conteudo, 0, 4000), 'd' => $dados === null ? null : json_encode($dados, JSON_UNESCAPED_UNICODE), 'ta' => $tarefaId]);
}

/**
 * Cria uma tarefa. Recusa se o tipo não for da responsabilidade do agente ou se ele estiver suspenso.
 * $origem: admin | agendada | agente:<nome>
 */
function iaTarefa(string $cid, string $agente, string $tipo, string $titulo, array $dados = [], string $origem = 'agendada', int $prioridade = 3, ?string $paiId = null, ?string $solicitante = null): string {
  $def = iaEquipe()[$agente] ?? throw new InvalidArgumentException("IA desconhecida: $agente");
  if (!in_array($tipo, $def['tipos'], true)) throw new InvalidArgumentException("\"$tipo\" não é responsabilidade da $def[nome].");
  $esc = iaEscopo($agente, $cid);
  if (!iaConfig($cid, $agente)['ativo']) throw new InvalidArgumentException("$def[nome] está suspensa pelo administrador.");
  $id = uuid();
  Db::exec('INSERT INTO ia_tarefas (id, confeitaria_id, agente, origem, tipo, titulo, dados, prioridade, pai_id, solicitada_por) VALUES (:id,:c,:a,:o,:t,:ti,:d,:p,:pai,:s)',
    ['id' => $id, 'c' => $esc, 'a' => $agente, 'o' => $origem, 't' => $tipo, 'ti' => mb_substr($titulo, 0, 200), 'd' => json_encode($dados + ['confeitaria' => $cid], JSON_UNESCAPED_UNICODE), 'p' => $prioridade, 'pai' => $paiId, 's' => $solicitante]);
  if (str_starts_with($origem, 'agente:')) {
    $de = substr($origem, 7);
    iaMsg($esc === IA_PLATAFORMA ? $cid : $esc, $de, $agente, 'ordem', $titulo, ['tipo' => $tipo], $id);
  }
  return $id;
}

/** Registra um erro (backend, interface, monitor ou teste). Mesmo erro = mesma linha com contador. */
function iaRegistrarErro(string $origem, string $mensagem, ?string $contexto = null, ?string $rota = null, string $nivel = 'erro', ?string $cid = null): ?string {
  try {
    $ass = sha1($origem . '|' . preg_replace('/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/', '#', $mensagem) . '|' . ($rota ?? ''));
    $id = Db::valor('SELECT id FROM ia_erros WHERE assinatura = :a', ['a' => $ass]);
    if ($id) {
      Db::exec("UPDATE ia_erros SET ocorrencias = ocorrencias + 1, ultimo_em = UTC_TIMESTAMP(), status = IF(status = 'resolvido', 'reaberto', status) WHERE id = :id", ['id' => $id]);
      return (string)$id;
    }
    $id = uuid();
    Db::exec('INSERT INTO ia_erros (id, confeitaria_id, origem, nivel, assinatura, mensagem, contexto, rota) VALUES (:id,:c,:o,:n,:a,:m,:ctx,:r)',
      ['id' => $id, 'c' => $cid ?? IA_PLATAFORMA, 'o' => $origem, 'n' => $nivel, 'a' => $ass, 'm' => mb_substr($mensagem, 0, 2000), 'ctx' => $contexto === null ? null : mb_substr($contexto, 0, 8000), 'r' => $rota === null ? null : mb_substr($rota, 0, 255)]);
    return $id;
  } catch (Throwable $e) { error_log('[ia] erro não registrado: ' . $e->getMessage()); return null; }
}

/** Administrador da plataforma (pode ver dados técnicos do sistema inteiro). */
function iaAdminPlataforma(): bool {
  try { return Ctx::$uid !== null && (bool)Db::valor('SELECT 1 FROM plataforma_administradores WHERE usuario_id = :u', ['u' => Ctx::$uid]); }
  catch (Throwable) { return false; }
}

/** Situação do serviço de IA (processo em segundo plano). */
function iaServico(): array {
  $v = (string)(Db::valor("SELECT valor FROM sistema WHERE chave = 'ia_trabalhador'") ?? '');
  [$quando, $desde, $host] = array_pad(explode('|', $v), 3, null);
  $online = $quando && strtotime($quando . ' UTC') > time() - 90;
  return ['online' => (bool)$online, 'ultimo_sinal' => $quando, 'em_funcionamento_desde' => $desde, 'servidor' => $host];
}

/** Campo JSON vindo do banco (o acesso a dados já decodifica alguns campos, como "dados"). */
function iaArr(mixed $v): array { return is_array($v) ? $v : (is_string($v) && $v !== '' ? (json_decode($v, true) ?: []) : []); }
