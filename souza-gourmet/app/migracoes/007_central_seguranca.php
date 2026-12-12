<?php
/**
 * Migração 007 — Central de Segurança.
 * Somente acréscimos (tabelas novas e colunas opcionais): nenhum dado existente é alterado ou apagado.
 *
 *  sessoes_usuario       sessões ativas (só o hash do identificador da sessão é guardado)
 *  eventos_autenticacao  histórico de login, logout, falhas, bloqueios, recuperações e suspeitas (nunca senhas)
 *  ips_autorizados       lista opcional de IPs/CIDRs com acesso administrativo
 *  config_seguranca      política por confeitaria (retenção, validade da sessão do administrador, MFA, restrição por IP)
 *  chaves_api            chaves de API (somente o hash do segredo), com escopos, limite, expiração e rotação
 *  chaves_api_uso        registro de utilização das chaves
 */
declare(strict_types=1);

return function (Migrador $m): void {
  // ---- colunas novas em usuarios (autenticação multifator e controle de troca de senha)
  $m->coluna('usuarios', 'mfa_segredo', 'VARCHAR(255) NULL');            // TOTP cifrado (AES-256-GCM); nunca em texto puro
  $m->coluna('usuarios', 'mfa_ativo', 'TINYINT(1) NOT NULL DEFAULT 0');
  $m->coluna('usuarios', 'mfa_codigos_reserva', 'LONGTEXT NULL');        // somente hashes dos códigos de emergência
  $m->coluna('usuarios', 'mfa_ultimo_passo', 'BIGINT NULL');             // impede reutilizar o mesmo código TOTP
  $m->coluna('usuarios', 'senha_alterada_em', 'DATETIME NULL');

  // ---- sessões
  $m->tabela('sessoes_usuario', "id CHAR(36) NOT NULL PRIMARY KEY, usuario_id CHAR(36) NOT NULL, confeitaria_id CHAR(36) NOT NULL,
    sid_hash CHAR(64) NOT NULL, ip VARCHAR(45) NULL, user_agent VARCHAR(255) NULL, dispositivo VARCHAR(20) NULL,
    criada_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ultima_atividade DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em DATETIME NOT NULL, revogada_em DATETIME NULL, revogada_por CHAR(36) NULL, motivo VARCHAR(40) NULL,
    UNIQUE KEY ses_sid_uk (sid_hash), KEY ses_usuario (usuario_id, revogada_em, expira_em), KEY ses_conf (confeitaria_id, ultima_atividade),
    CONSTRAINT fk_ses_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE");

  // ---- histórico de autenticação (sem senhas; e-mails de contas inexistentes ficam mascarados)
  $m->tabela('eventos_autenticacao', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, confeitaria_id CHAR(36) NULL, usuario_id CHAR(36) NULL,
    tipo VARCHAR(30) NOT NULL, resultado VARCHAR(12) NOT NULL, sessao_id CHAR(36) NULL, email_mascarado VARCHAR(120) NULL,
    ip VARCHAR(45) NULL, user_agent VARCHAR(255) NULL, dispositivo VARCHAR(20) NULL, detalhes VARCHAR(255) NULL,
    suspeito TINYINT(1) NOT NULL DEFAULT 0, criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY eva_conf (confeitaria_id, criado_em), KEY eva_usuario (usuario_id, criado_em), KEY eva_tipo (tipo, criado_em), KEY eva_ip (ip, criado_em),
    CONSTRAINT fk_eva_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_eva_res CHECK (resultado IN ('ok','falha','bloqueado','pendente'))");

  // ---- restrição por IP e política de segurança
  $m->tabela('ips_autorizados', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, cidr VARCHAR(50) NOT NULL,
    descricao VARCHAR(120) NULL, criado_por CHAR(36) NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY ipa_uk (confeitaria_id, cidr),
    CONSTRAINT fk_ipa_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE");

  $m->tabela('config_seguranca', "confeitaria_id CHAR(36) NOT NULL, chave VARCHAR(40) NOT NULL, valor VARCHAR(120) NOT NULL,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, atualizado_por CHAR(36) NULL,
    PRIMARY KEY (confeitaria_id, chave),
    CONSTRAINT fk_cfs_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE");

  // ---- chaves de API
  $m->tabela('chaves_api', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL, nome VARCHAR(80) NOT NULL,
    prefixo VARCHAR(20) NOT NULL, segredo_hash CHAR(64) NOT NULL, ambiente VARCHAR(14) NOT NULL, escopos LONGTEXT NOT NULL,
    limite_por_hora INT NOT NULL DEFAULT 600, expira_em DATETIME NULL, revogada_em DATETIME NULL, substitui_id CHAR(36) NULL,
    ultimo_uso DATETIME NULL, criado_por CHAR(36) NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY cha_prefixo_uk (prefixo), KEY cha_conf (confeitaria_id, revogada_em),
    CONSTRAINT fk_cha_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
    CONSTRAINT ck_cha_amb CHECK (ambiente IN ('producao','desenvolvimento'))");

  $m->tabela('chaves_api_uso', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, chave_id CHAR(36) NOT NULL, rota VARCHAR(80) NOT NULL,
    metodo VARCHAR(8) NOT NULL, status SMALLINT NOT NULL, ip VARCHAR(45) NULL, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY cau_chave (chave_id, criado_em),
    CONSTRAINT fk_cau_chave FOREIGN KEY (chave_id) REFERENCES chaves_api(id) ON DELETE CASCADE");
};
