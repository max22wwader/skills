<?php
/**
 * Automação 9/10: geração automática de relatórios semanais e mensais, atualização de contas atrasadas,
 * horas e backup semanal automático (funciona sem ninguém logado quando agendado no Windows/cron).
 * No XAMPP roda de duas formas: (1) automaticamente, no máximo 1x por hora, durante o uso do sistema;
 * (2) pelo Agendador de Tarefas do Windows/cron:  php app/agendador.php   (opcional: --hoje=AAAA-MM-DD)
 */
declare(strict_types=1);

function executarAgendamentos(?string $hoje = null): int {
  Ctx::$cid = null; Ctx::$uid = null; Ctx::$papel = 'nenhum';
  // Retenção dos registros de segurança (política da Central de Segurança)
  try { aplicarRetencaoSeguranca(); } catch (Throwable $e) { error_log('[agendador] retenção: ' . $e->getMessage()); }
  // Backup semanal automático (dia e horário configurados pelo administrador)
  try { executarBackupSemanalSePendente(); } catch (Throwable $e) { error_log('[agendador] backup: ' . $e->getMessage()); }
  return 0;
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
  echo "Agendamentos executados.\n";
}
