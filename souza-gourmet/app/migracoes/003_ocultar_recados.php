<?php
/**
 * Migração 003 — funcionários podem tirar avisos e mensagens da própria lista (sem apagar para os outros).
 * Somente acréscimo: nova coluna em recados_lidos.
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->coluna('recados_lidos', 'oculto', 'TINYINT(1) NOT NULL DEFAULT 0');
};
