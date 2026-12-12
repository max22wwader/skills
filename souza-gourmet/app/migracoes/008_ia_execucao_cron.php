<?php
/**
 * Migração 008 — equipe de IA em execução por Cron (hospedagem compartilhada, sem Docker).
 * Somente acréscimos: registro de cada execução do trabalhador e horário da próxima tentativa de tarefas com falha temporária.
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->tabela('ia_execucoes', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, modo VARCHAR(12) NOT NULL DEFAULT 'cron',
    status VARCHAR(16) NOT NULL DEFAULT 'em_andamento', iniciado_em DATETIME NOT NULL, ultimo_sinal DATETIME NOT NULL, finalizado_em DATETIME NULL,
    ciclos INT NOT NULL DEFAULT 0, tarefas INT NOT NULL DEFAULT 0, tarefas_com_erro INT NOT NULL DEFAULT 0, recuperadas INT NOT NULL DEFAULT 0,
    motivo_fim VARCHAR(40) NULL, erro VARCHAR(500) NULL, php_versao VARCHAR(20) NULL, memoria_pico_kb INT NULL, servidor VARCHAR(80) NULL,
    KEY iaex_ini (iniciado_em), KEY iaex_st (status, ultimo_sinal)");
  $m->coluna('ia_tarefas', 'proxima_tentativa_em', 'DATETIME NULL');
};
