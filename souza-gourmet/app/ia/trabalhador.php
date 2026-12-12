<?php
/**
 * SERVIÇO DA EQUIPE DE IA — processo em segundo plano, independente de navegador.
 *   php app/ia/trabalhador.php            ciclo contínuo (Docker: container "ia")
 *   php app/ia/trabalhador.php --uma-vez  um ciclo (testes)
 *   php app/ia/trabalhador.php --duracao=50  MODO CRON (hospedagem compartilhada, sem Docker/SSH): o Cron do hPanel
 *                                         chama este comando a cada minuto; ele trabalha ~50 s e encerra sozinho.
 * Modo cron: só UMA execução por vez (trava do MySQL "vdc_ia_proc" mantida durante toda a execução — um Cron
 * que chegar enquanto a anterior ainda roda encerra na hora); ao iniciar, recupera tarefas interrompidas;
 * falhas temporárias (rede, limite da API, banco ocupado) são repetidas com espera crescente, até 3 tentativas.
 * A cada ciclo (3 s): mensagens novas de clientes, agenda (monitoramento a cada minuto, supervisão,
 * relatórios e testes periódicos) e a fila de tarefas por prioridade. Atividade da IA nunca roda dentro das
 * requisições dos usuários, então não deixa o sistema lento para eles.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require dirname(__DIR__) . '/carregar.php';

function iaSaida(string $m): void { fwrite(STDOUT, '[ia] ' . gmdate('H:i:s') . " $m\n"); }

const IA_MAX_TENTATIVAS = 3;
/** Contadores da execução atual (gravados em ia_execucoes). */
function iaEstatistica(string $k, int $n = 1): int { static $c = ['ciclos' => 0, 'tarefas' => 0, 'erros' => 0, 'recuperadas' => 0]; $c[$k] += $n; return $c[$k]; }

/** Falha que costuma passar sozinha: rede, limite/sobrecarga da API, banco ocupado. Chave ausente, orçamento esgotado e erros de lógica não repetem. */
function iaErroTransitorio(Throwable $e): bool {
  if ($e instanceof IANaoConfigurada || $e instanceof IAOrcamentoEsgotado) return false;
  if ($e instanceof IAErro) return (bool)preg_match('/Sem conexão|HTTP (408|409|429|5\d\d)\b/', $e->getMessage());
  if ($e instanceof PDOException) return in_array((int)($e->errorInfo[1] ?? 0), [1205, 1213, 2002, 2006, 2013], true); // espera de trava, deadlock, conexão perdida
  return false;
}

/**
 * Tarefas "em_execucao" sem processo vivo (execução anterior interrompida: limite da hospedagem, queda, atualização).
 * Só é chamado com a trava do processo em mãos — então nenhuma outra execução existe e toda tarefa assim está órfã.
 * Tarefas "comando" ficam em_execucao de propósito enquanto as filhas trabalham (a Gerente as acompanha).
 */
function iaRecuperarInterrompidas(): int {
  $n = 0;
  foreach (Db::todos("SELECT id, confeitaria_id, agente, titulo, tentativas FROM ia_tarefas WHERE status = 'em_execucao' AND tipo <> 'comando'") as $x) {
    if ((int)$x['tentativas'] < IA_MAX_TENTATIVAS) {
      Db::exec("UPDATE ia_tarefas SET status = 'pendente', proxima_tentativa_em = NULL WHERE id = :id AND status = 'em_execucao'", ['id' => $x['id']]);
      iaLog($x['confeitaria_id'], $x['agente'], 'tarefa_recuperada', "Execução anterior interrompida; tarefa devolvida à fila: {$x['titulo']}", $x['id']);
    } else {
      Db::exec("UPDATE ia_tarefas SET status = 'falhou', erro = CONCAT('Execução interrompida ', :t, ' vezes.'), resumo = 'Execução interrompida repetidamente.', concluido_em = UTC_TIMESTAMP() WHERE id = :id AND status = 'em_execucao'", ['t' => (string)$x['tentativas'], 'id' => $x['id']]);
      iaLog($x['confeitaria_id'], $x['agente'], 'tarefa_abandonada', "Interrompida {$x['tentativas']} vezes; marcada como falha: {$x['titulo']}", $x['id'], true);
      iaMsg($x['confeitaria_id'], $x['agente'], 'gerente', 'alerta', "Tarefa interrompida {$x['tentativas']} vezes: {$x['titulo']}", null, $x['id']);
    }
    $n++;
  }
  return $n;
}

/** Executa uma tarefa já reservada. */
function iaExecutarTarefa(array $t): void {
  $d = iaArr($t['dados']) ?: [];
  $cid = $t['confeitaria_id'] === IA_PLATAFORMA ? ($d['confeitaria'] ?? IA_PLATAFORMA) : $t['confeitaria_id'];
  iaDefinirContexto($cid === IA_PLATAFORMA ? null : $cid);
  $h = [
    'gerente:comando' => 'iaGerenteComando', 'financeira:analise' => 'iaFinTarefaAnalise', 'financeira:reduzir_custos' => 'iaFinTarefaAnalise',
    'atendimento:responder' => 'iaAtendTarefaResponder', 'testes:suite_completa' => 'iaTestesTarefa', 'testes:reteste' => 'iaTestesTarefa',
    'manutencao:verificar_modulos' => 'iaManutVerificar', 'manutencao:analisar_erro' => 'iaManutAnalisarErro',
    'auditora:auditoria_geral' => 'iaAuditoriaGeral', 'auditora:revisar_respostas' => 'iaAuditoriaRespostas',
  ];
  $d['confeitaria'] = $d['confeitaria'] ?? $cid;
  if ($t['tipo'] === 'reduzir_custos') $d['foco'] = 'reduzir_custos';
  iaSaida("{$t['agente']}:{$t['tipo']} — {$t['titulo']}");
  $transitorio = false;
  try {
    if (!iaConfig($d['confeitaria'] === IA_PLATAFORMA ? IA_PLATAFORMA : $d['confeitaria'], $t['agente'])['ativo']) $r = ['status' => 'cancelada', 'resumo' => 'IA suspensa pelo administrador.'];
    elseif ($t['tipo'] === 'revisar') $r = iaRevisar($t, $d, $t['agente']);
    elseif (isset($h[$t['agente'] . ':' . $t['tipo']])) $r = ($h[$t['agente'] . ':' . $t['tipo']])($t, $d);
    else $r = ['status' => 'falhou', 'resumo' => 'Tipo de tarefa sem executor.'];
  } catch (Throwable $e) {
    Db::desfazer();
    $r = ['status' => 'falhou', 'resumo' => 'Erro: ' . $e->getMessage()];
    $transitorio = iaErroTransitorio($e);
    error_log('[ia] ' . $e);
    Db::exec('UPDATE ia_agentes SET ultimo_erro = :e WHERE confeitaria_id = :c AND agente = :a', ['e' => mb_substr($e->getMessage(), 0, 1000), 'c' => $t['confeitaria_id'], 'a' => $t['agente']]);
  }
  // Falha temporária: volta para a fila com espera crescente (1, 2 e 4 min), no máximo IA_MAX_TENTATIVAS vezes
  if ($r['status'] === 'falhou' && $transitorio && (int)$t['tentativas'] < IA_MAX_TENTATIVAS) {
    $espera = 60 * (2 ** max(0, (int)$t['tentativas'] - 1));
    Db::exec("UPDATE ia_tarefas SET status = 'pendente', erro = :e, resumo = :r, proxima_tentativa_em = UTC_TIMESTAMP() + INTERVAL $espera SECOND WHERE id = :id",
      ['e' => mb_substr((string)$r['resumo'], 0, 2000), 'r' => 'Falha temporária; nova tentativa em ' . ($espera / 60) . ' min.', 'id' => $t['id']]);
    iaLog($t['confeitaria_id'], $t['agente'], 'tentativa_adiada', "Tentativa {$t['tentativas']} de " . IA_MAX_TENTATIVAS . " falhou ({$r['resumo']}); nova tentativa em " . ($espera / 60) . ' min.', $t['id']);
    iaEstatistica('erros');
    return;
  }
  if ($r['status'] === 'falhou') iaEstatistica('erros');
  Db::exec('UPDATE ia_tarefas SET status = :s, resumo = :r, resultado = COALESCE(:res, resultado), erro = :e, concluido_em = IF(:s2 IN (\'concluida\',\'falhou\',\'cancelada\',\'reprovada\'), UTC_TIMESTAMP(), concluido_em) WHERE id = :id', [
    's' => $r['status'], 's2' => $r['status'], 'r' => mb_substr((string)($r['resumo'] ?? ''), 0, 2000), 'res' => isset($r['resultado']) ? json_encode($r['resultado'], JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR) : null,
    'e' => $r['status'] === 'falhou' ? mb_substr((string)$r['resumo'], 0, 2000) : null, 'id' => $t['id']]);
  if ($r['status'] === 'falhou') iaMsg($t['confeitaria_id'], $t['agente'], 'gerente', 'alerta', "Falhou: {$t['titulo']} — {$r['resumo']}", null, $t['id']);
  elseif (in_array($r['status'], ['concluida', 'aguardando_auditoria'], true) && $t['agente'] !== 'gerente') iaMsg($t['confeitaria_id'], $t['agente'], 'gerente', 'relatorio', "{$t['titulo']}: " . ($r['resumo'] ?? ''), null, $t['id']);
}

/** Contexto do programa para a confeitaria (consultas filtradas por @cid), agindo como o sistema. */
function iaDefinirContexto(?string $cid): void {
  if ($cid === null) { Ctx::$cid = null; Ctx::$uid = null; Ctx::$papel = 'nenhum'; Db::exec('SET @cid = NULL, @uid = NULL, @papel = NULL'); return; }
  $adm = Db::valor("SELECT id FROM usuarios WHERE confeitaria_id = :c AND papel = 'admin' AND ativo = 1 ORDER BY created_at LIMIT 1", ['c' => $cid]);
  Ctx::definir($cid, (string)$adm, 'admin');
  Ctx::$uid = null; // ações da IA não são atribuídas a uma pessoa
  Db::exec('SET @uid = NULL');
}

function iaAgendado(string $chave, int $segundos): bool {
  $k = substr('ia_ag_' . $chave, 0, 60);
  $ult = Db::valor('SELECT valor FROM sistema WHERE chave = :k', ['k' => $k]);
  if ($ult && (int)$ult > time() - $segundos) return false;
  Db::exec('INSERT INTO sistema (chave, valor) VALUES (:k, :v) ON DUPLICATE KEY UPDATE valor = VALUES(valor)', ['k' => $k, 'v' => (string)time()]);
  return true;
}

function iaEmManutencao(): bool {
  try { $m = Db::valor("SELECT valor FROM plataforma_estado WHERE chave = 'manutencao'"); return $m && !empty(json_decode((string)$m, true)['ativa']); } catch (Throwable) { return false; }
}

function iaCiclo(string $desde, ?int $limite = null): void {
  Db::exec("INSERT INTO sistema (chave, valor) VALUES ('ia_trabalhador', :v) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", ['v' => gmdate('Y-m-d H:i:s') . '|' . $desde . '|' . (gethostname() ?: '?')]);
  Db::exec("INSERT INTO sistema (chave, valor) VALUES ('ia_modelo', :v) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", ['v' => (IA::configurada() ? '1' : '0') . '|' . IA::modeloPadrao() . '|' . gmdate('Y-m-d H:i:s')]);
  $manut = iaEmManutencao();

  // Monitoramento 24 h (também durante a manutenção: só leitura)
  if (iaConfig(IA_PLATAFORMA, 'manutencao')['ativo'] && iaPode(IA_PLATAFORMA, 'manutencao', 'monitorar') && iaAgendado('monitor', 60)) {
    iaDefinirContexto(null);
    $al = iaMonitorar();
    foreach ($al as $a) iaMsg(IA_PLATAFORMA, 'manutencao', 'gerente', 'alerta', $a['mensagem'], $a);
    if ($al) iaLog(IA_PLATAFORMA, 'manutencao', 'monitoramento', count($al) . ' alerta(s): ' . implode(' | ', array_column($al, 'mensagem')));
    else Db::exec("UPDATE ia_agentes SET ultima_atividade = UTC_TIMESTAMP() WHERE confeitaria_id = '*' AND agente = 'manutencao'");
  }
  if ($manut) return; // durante uma atualização do sistema a equipe não executa tarefas

  iaGarantirConfig(IA_PLATAFORMA, 'manutencao'); iaGarantirConfig(IA_PLATAFORMA, 'testes');
  iaDefinirContexto(null); iaGerenteSupervisionar(IA_PLATAFORMA); // supervisão a cada ciclo (consultas leves)
  // Testes periódicos (padrão: a cada 6 horas)
  $intTestes = (int)IA::env('IA_TESTES_INTERVALO', '21600'); // 0 = só sob demanda
  if ($intTestes > 0 && function_exists('proc_open') && iaConfig(IA_PLATAFORMA, 'testes')['ativo'] && iaAgendado('testes_periodicos', max(1800, $intTestes)) && !Db::valor("SELECT 1 FROM ia_tarefas WHERE agente = 'testes' AND status IN ('pendente','em_execucao')"))
    iaTarefa(IA_PLATAFORMA, 'testes', 'suite_completa', 'Bateria periódica de testes', [], 'agendada', 4);

  foreach (Db::todos('SELECT id FROM confeitarias') as $c) {
    $cid = $c['id'];
    iaDefinirContexto($cid);
    if (!Db::valor("SELECT 1 FROM usuarios WHERE confeitaria_id = :c AND papel = 'admin' AND ativo = 1", ['c' => $cid])) continue;
    foreach (['gerente', 'atendimento', 'financeira', 'auditora'] as $ag) iaGarantirConfig($cid, $ag);
    if (iaConfig($cid, 'atendimento')['ativo']) iaAtendBuscarNovas($cid);
    if (iaConfig($cid, 'gerente')['ativo']) iaGerenteSupervisionar($cid);
    // Relatório financeiro diário automático (uma vez por dia, depois das 6h de Brasília)
    $hora = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G');
    if ($hora >= 6 && iaConfig($cid, 'financeira')['ativo'] && iaPode($cid, 'financeira', 'gerar_relatorios') && iaAgendado('fin_diario_' . $cid, 20 * 3600))
      iaTarefa($cid, 'financeira', 'analise', 'Relatório financeiro diário (mês até hoje)', ['de' => inicioMes(hojeSP()), 'ate' => hojeSP()], 'agendada', 4);
    if (iaConfig($cid, 'auditora')['ativo'] && iaAgendado('auditoria_' . $cid, 24 * 3600)) iaTarefa($cid, 'auditora', 'auditoria_geral', 'Auditoria diária da equipe', [], 'agendada', 4);
  }

  // Fila: até 5 tarefas por ciclo, por prioridade (1 = atendimento ao cliente primeiro). Tarefas com nova tentativa
  // agendada só entram depois do horário. No modo cron, nenhuma tarefa nova começa perto do fim da execução.
  for ($i = 0; $i < 5; $i++) {
    if ($limite !== null && time() >= $limite) break;
    $t = Db::um("SELECT * FROM ia_tarefas WHERE status = 'pendente' AND (proxima_tentativa_em IS NULL OR proxima_tentativa_em <= UTC_TIMESTAMP()) ORDER BY prioridade, criado_em LIMIT 1");
    if (!$t) break;
    // Reserva atômica: se outra execução pegou a mesma tarefa, o UPDATE não altera nenhuma linha e ela é pulada
    if (Db::exec("UPDATE ia_tarefas SET status = 'em_execucao', iniciado_em = UTC_TIMESTAMP(), tentativas = tentativas + 1, proxima_tentativa_em = NULL WHERE id = :id AND status = 'pendente'", ['id' => $t['id']]) !== 1) continue;
    $t['tentativas'] = (int)$t['tentativas'] + 1;
    iaEstatistica('tarefas');
    iaExecutarTarefa($t);
  }
}

$umaVez = in_array('--uma-vez', $argv, true);
$duracao = 0;
foreach ($argv as $a) if (str_starts_with($a, '--duracao=')) $duracao = max(30, (int)substr($a, 10));
$cron = $duracao > 0 && !$umaVez;
$inicioServico = time();
$limite = $cron ? $inicioServico + $duracao : null;
$desde = gmdate('Y-m-d H:i:s');
if ($cron) {
  // Limites realistas de hospedagem compartilhada: a chamada ao modelo não pode passar do prazo da execução
  if (getenv('IA_TIMEOUT') === false) putenv('IA_TIMEOUT=' . max(20, min(120, $duracao)));
  @ini_set('memory_limit', '256M');
}
garantirMigracoes();
$pdo = Db::pdo();

/** Trava de processo: uma única execução do trabalhador por vez (vale entre execuções do Cron e entre servidores). */
function iaTravarProcesso(PDO $pdo): bool { return (bool)(int)$pdo->query("SELECT GET_LOCK('vdc_ia_proc', 0)")->fetchColumn(); }
if (!iaTravarProcesso($pdo)) { iaSaida('já existe uma execução do trabalhador em andamento; esta encerra (sem duplicar tarefas)'); exit(0); }

$execId = null;
function iaExecucaoAtualizar(?int $id, array $campos): void {
  if (!$id) return;
  $set = []; $p = ['id' => $id];
  foreach ($campos as $k => $v) { $set[] = "$k = :$k"; $p[$k] = $v; }
  try { Db::exec('UPDATE ia_execucoes SET ultimo_sinal = UTC_TIMESTAMP(), ' . implode(', ', $set) . ' WHERE id = :id', $p); }
  catch (Throwable $e) { error_log('[ia] execução não atualizada: ' . $e->getMessage()); }
}
try {
  $recuperadas = iaRecuperarInterrompidas();
  iaEstatistica('recuperadas', $recuperadas);
  Db::exec("UPDATE ia_execucoes SET status = 'interrompida', finalizado_em = ultimo_sinal, motivo_fim = 'processo encerrado sem aviso' WHERE status = 'em_andamento'");
  Db::exec('DELETE FROM ia_execucoes WHERE iniciado_em < UTC_TIMESTAMP() - INTERVAL 14 DAY');
  Db::exec("INSERT INTO ia_execucoes (modo, iniciado_em, ultimo_sinal, php_versao, servidor, recuperadas) VALUES (:m, UTC_TIMESTAMP(), UTC_TIMESTAMP(), :v, :s, :r)",
    ['m' => $cron ? 'cron' : ($umaVez ? 'uma_vez' : 'continuo'), 'v' => PHP_VERSION, 's' => substr((string)(gethostname() ?: '?'), 0, 80), 'r' => $recuperadas]);
  $execId = (int)Db::pdo()->lastInsertId();
  if ($recuperadas) iaSaida("$recuperadas tarefa(s) interrompida(s) recuperada(s)");
} catch (Throwable $e) { iaSaida('falha ao registrar a execução: ' . $e->getMessage()); }

iaSaida('trabalhador iniciado (' . ($cron ? "modo cron, {$duracao}s" : ($umaVez ? 'um ciclo' : 'contínuo')) . ') — ' . (IA::configurada() ? 'modelo ' . IA::modeloPadrao() : 'modelo de IA NÃO configurado (verificações automáticas continuam)'));
$motivo = 'fim'; $erroFinal = null;
while (true) {
  try {
    // Mesmo com a trava do processo, o ciclo mantém a própria trava (vários servidores com este serviço: um ciclo por vez)
    if ((int)$pdo->query("SELECT GET_LOCK('vdc_ia', 0)")->fetchColumn()) {
      try { iaCiclo($desde, $limite); iaEstatistica('ciclos'); } finally { $pdo->query("SELECT RELEASE_LOCK('vdc_ia')"); }
    }
    iaExecucaoAtualizar($execId, ['ciclos' => iaEstatistica('ciclos', 0), 'tarefas' => iaEstatistica('tarefas', 0), 'tarefas_com_erro' => iaEstatistica('erros', 0)]);
  } catch (Throwable $e) {
    iaSaida('erro no ciclo: ' . $e->getMessage());
    $erroFinal = mb_substr($e->getMessage(), 0, 500);
    try { Db::desfazer(); } catch (Throwable) {}
    iaRegistrarErro('trabalhador', $e->getMessage(), $e->getFile() . ':' . $e->getLine());
    if ($umaVez) { $motivo = 'erro'; break; }
    sleep(5);
    Db::reiniciar(); $pdo = Db::pdo();
    if (!iaTravarProcesso($pdo)) { iaSaida('a trava do processo foi perdida e outra execução assumiu; encerrando'); $motivo = 'trava perdida'; break; }
  }
  if ($umaVez) { $motivo = 'um ciclo'; break; }
  if ($limite !== null && time() >= $limite) { iaSaida('fim do tempo desta execução (o Cron inicia a próxima)'); $motivo = 'tempo'; break; }
  sleep(3);
}
iaExecucaoAtualizar($execId, ['status' => $motivo === 'erro' ? 'erro' : 'concluida', 'finalizado_em' => gmdate('Y-m-d H:i:s'), 'motivo_fim' => $motivo, 'erro' => $erroFinal,
  'ciclos' => iaEstatistica('ciclos', 0), 'tarefas' => iaEstatistica('tarefas', 0), 'tarefas_com_erro' => iaEstatistica('erros', 0), 'memoria_pico_kb' => (int)(memory_get_peak_usage(true) / 1024)]);
try { $pdo->query("SELECT RELEASE_LOCK('vdc_ia_proc')"); } catch (Throwable) {}
exit($motivo === 'erro' ? 1 : 0);
