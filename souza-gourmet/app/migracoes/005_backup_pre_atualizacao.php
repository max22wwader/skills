<?php
/**
 * Migração 005 — backups feitos antes de cada atualização do sistema (Central de Atualizações) ganham tipo próprio.
 * Só amplia a regra de validação da coluna tipo; nenhum dado é alterado.
 */
declare(strict_types=1);

return function (Migrador $m): void {
  if ($m->existeRestricao('backups', 'ck_bkp')) $m->sql('ALTER TABLE backups DROP CONSTRAINT ck_bkp');
  $m->sql("ALTER TABLE backups ADD CONSTRAINT ck_bkp CHECK (tipo IN ('automatico','manual','pre_migracao','pre_restauracao','pre_atualizacao') AND status IN ('em_andamento','verificado','integro','falhou'))");
};
