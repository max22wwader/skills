<?php
/**
 * Migração 004 — gerenciamento de usuários e recados para clientes.
 *  - usuarios.removido_em: conta removida pelo administrador (sem acesso; histórico de ponto, vendas e auditoria preservado);
 *  - recados.publico: 'equipe' (padrão, como antes) ou 'clientes'.
 * Somente acréscimos: os registros existentes continuam como estão (recados existentes = equipe).
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->coluna('usuarios', 'removido_em', 'DATETIME NULL');
  $m->coluna('recados', 'publico', "VARCHAR(10) NOT NULL DEFAULT 'equipe'");
};
