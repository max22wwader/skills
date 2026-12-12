<?php
/**
 * Migração 009 — Gerador Inteligente de Posts (somente acréscimos; nenhuma tabela existente é alterada).
 * posts_gerados: o post (sempre nasce como rascunho). posts_versoes: cada edição/geração é uma versão (histórico).
 * posts_referencias: links e imagens de referência já analisadas (a análise fica em cache pelo hash do conteúdo).
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->tabela('posts_gerados', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL,
    titulo VARCHAR(200) NOT NULL, comando TEXT NULL, plataforma VARCHAR(20) NOT NULL DEFAULT 'instagram', formato VARCHAR(20) NOT NULL DEFAULT 'feed',
    objetivo VARCHAR(40) NOT NULL DEFAULT 'divulgacao', modelo_arte VARCHAR(20) NOT NULL DEFAULT 'classico', produto_ids TEXT NULL, referencia_ids TEXT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'rascunho', versao_atual INT NOT NULL DEFAULT 1, grupo_id CHAR(36) NULL,
    aprovado_por CHAR(36) NULL, aprovado_em DATETIME NULL, criado_por CHAR(36) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY pg_conf (confeitaria_id, status, updated_at), KEY pg_grupo (grupo_id),
    CONSTRAINT fk_pg_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE");
  $m->tabela('posts_versoes', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, post_id CHAR(36) NOT NULL, versao INT NOT NULL,
    conteudo MEDIUMTEXT NOT NULL, arquivos TEXT NULL, origem VARCHAR(12) NOT NULL DEFAULT 'ia', avisos TEXT NULL, criado_por CHAR(36) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY pv_uk (post_id, versao), KEY pv_conf (confeitaria_id),
    CONSTRAINT fk_pv_post FOREIGN KEY (post_id) REFERENCES posts_gerados(id) ON DELETE CASCADE");
  $m->tabela('posts_referencias', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, tipo VARCHAR(10) NOT NULL, origem VARCHAR(500) NULL,
    arquivo VARCHAR(80) NULL, hash CHAR(64) NOT NULL, analise MEDIUMTEXT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pendente', observacao VARCHAR(300) NULL,
    criado_por CHAR(36) NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY pr_conf (confeitaria_id, created_at), KEY pr_hash (confeitaria_id, hash),
    CONSTRAINT fk_pr_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE");
};
