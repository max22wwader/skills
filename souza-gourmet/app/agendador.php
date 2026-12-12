<?php
/**
 * Automação 9/10: geração automática de relatórios semanais e mensais, atualização de contas atrasadas,
 * horas e backup semanal automático (funciona sem ninguém logado quando agendado no Windows/cron).
 * No XAMPP roda de duas formas: (1) automaticamente, no máximo 1x por hora, durante o uso do sistema;
 * (2) pelo Agendador de Tarefas do Windows/cron:  php app/agendador.php   (opcional: --hoje=AAAA-MM-DD)
 */
declare(strict_types=1);

function executarAgendamentos(?string $hoje = null): int {
  $hoje ??= hojeSP();
  $cs = Db::todos(
    "SELECT c.id, c.dia_fechamento_semanal, c.relatorio_automatico, " . dataLocal('c.created_at') . " criada,
            (SELECT id FROM usuarios u WHERE u.confeitaria_id = c.id AND u.papel = 'admin' AND u.ativo = 1 ORDER BY u.created_at LIMIT 1) admin_id
       FROM confeitarias c");
  $gerados = 0;
  foreach ($cs as $c) {
    if (!$c['admin_id']) continue;
    try {
      Db::iniciar();
      Ctx::definir($c['id'], $c['admin_id'], 'admin');
      atualizarAtrasadas();
      if ($c['relatorio_automatico']) {
        foreach (['semanal', 'mensal'] as $tipo) {
          [$de, $ate] = periodoPadrao($tipo, (int)$c['dia_fechamento_semanal'], $hoje);
          if ($ate < $c['criada']) continue; // não gera relatórios de períodos anteriores ao cadastro
          if (!Db::valor('SELECT 1 FROM relatorios WHERE confeitaria_id = @cid AND tipo = :t AND periodo_inicio = :de AND periodo_fim = :ate', ['t' => $tipo, 'de' => $de, 'ate' => $ate])) {
            salvarRelatorio($tipo, $de, $ate, null, true);
            $gerados++;
          }
        }
      }
      Db::confirmar();
    } catch (Throwable $e) {
      Db::desfazer();
      error_log('[agendador] ' . $c['id'] . ': ' . $e->getMessage());
    }
  }
  Ctx::$cid = null; Ctx::$uid = null; Ctx::$papel = 'nenhum';
  // Retenção dos registros de segurança (política da Central de Segurança)
  try { aplicarRetencaoSeguranca(); } catch (Throwable $e) { error_log('[agendador] retenção: ' . $e->getMessage()); }
  // Backup semanal automático (dia e horário configurados pelo administrador)
  try { executarBackupSemanalSePendente(); } catch (Throwable $e) { error_log('[agendador] backup: ' . $e->getMessage()); }
  return $gerados;
}

/** Executa os agendamentos se a última execução tiver sido há mais de 1 hora (chamado nas requisições). */
function agendamentoPendente(): bool {
  $ult = Db::valor("SELECT valor FROM sistema WHERE chave = 'agendador'");
  $hora = gmdate('Y-m-d H');
  if ($ult === $hora) return false;
  // Marca antes de executar para que requisições simultâneas não repitam o trabalho
  $n = Db::exec("INSERT INTO sistema (chave, valor) VALUES ('agendador', :h) ON DUPLICATE KEY UPDATE valor = IF(valor = :h2, valor, VALUES(valor))", ['h' => $hora, 'h2' => $hora]);
  return $n > 0;
}

if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
  require __DIR__ . '/carregar.php';
  garantirMigracoes();
  $hoje = null;
  foreach ($argv as $a) if (str_starts_with($a, '--hoje=')) $hoje = substr($a, 7);
  if ($hoje !== null && !dataValida($hoje)) { fwrite(STDERR, "Data inválida: $hoje\n"); exit(1); }
  if (in_array('--backup', $argv, true)) {
    $b = executarBackup('manual');
    echo "Backup: {$b['arquivo']} — {$b['status']} — {$b['verificacao']}\n";
    exit($b['status'] === 'falhou' ? 1 : 0);
  }
  $n = executarAgendamentos($hoje);
  echo "Relatórios gerados: $n\n";
}
