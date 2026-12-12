<?php
/**
 * Migração 011 — Central de Arquivos e Códigos (somente acréscimos).
 * central_itens: cada arquivo/código armazenado. central_versoes: histórico de versões (cada envio/substituição vira uma versão).
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->tabela('central_itens', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, tipo VARCHAR(8) NOT NULL, categoria VARCHAR(20) NOT NULL,
    nome VARCHAR(120) NOT NULL, formato VARCHAR(12) NOT NULL, descricao VARCHAR(300) NULL, destino VARCHAR(200) NULL,
    versao_atual INT NOT NULL DEFAULT 1, preparado_versao INT NULL, preparado_pacote CHAR(36) NULL, criado_por CHAR(36) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY ci_nome (confeitaria_id, tipo, nome), KEY ci_cat (confeitaria_id, categoria, updated_at)");
  $m->tabela('central_versoes', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, item_id CHAR(36) NOT NULL, versao INT NOT NULL,
    arquivo CHAR(40) NOT NULL, tamanho BIGINT NOT NULL DEFAULT 0, sha256 CHAR(64) NOT NULL, mime VARCHAR(60) NULL, nota VARCHAR(300) NULL,
    analise TEXT NULL, enviado_por CHAR(36) NULL, enviado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY cv_item (item_id, versao), KEY cv_conf (confeitaria_id, enviado_em)");
};
