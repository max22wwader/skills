<?php
/**
 * Migração 010 — Central de Manutenção e Atualizações (somente acréscimos).
 * atualizacoes_pacotes: cada pacote enviado, sua análise, aprovação e estado.
 * atualizacoes_historico: trilha de tudo que foi aplicado/revertido (com o backup feito antes).
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->tabela('atualizacoes_pacotes', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, nome VARCHAR(120) NOT NULL, versao VARCHAR(40) NOT NULL,
    descricao VARCHAR(500) NULL, arquivo VARCHAR(80) NOT NULL, tamanho BIGINT NOT NULL DEFAULT 0, sha256 CHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'analisado', risco VARCHAR(8) NOT NULL DEFAULT 'baixo', analise MEDIUMTEXT NULL,
    enviado_por CHAR(36) NULL, aprovado_por CHAR(36) NULL, aprovado_em DATETIME NULL, aplicado_em DATETIME NULL, revertido_em DATETIME NULL, erro VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY ap_conf (confeitaria_id, created_at)");
  $m->tabela('atualizacoes_historico', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, pacote_id CHAR(36) NULL, acao VARCHAR(16) NOT NULL,
    sucesso TINYINT(1) NOT NULL DEFAULT 1, detalhes MEDIUMTEXT NULL, backup_arquivo VARCHAR(120) NULL, usuario_id CHAR(36) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), KEY ah_conf (confeitaria_id, created_at)");
};
