<?php
/**
 * Migração 006 — Central de Inteligência Artificial e Aparência.
 * Somente acréscimos: tabelas novas da equipe de IA, colunas novas opcionais. Nenhum dado existente é alterado.
 *
 * Escopo: confeitaria_id = '*' significa "plataforma" (testes e manutenção do sistema inteiro);
 * os demais registros pertencem a uma confeitaria (atendimento, financeiro, gerente, auditora).
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $m->tabela('ia_agentes', "confeitaria_id VARCHAR(36) NOT NULL, agente VARCHAR(20) NOT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1, limitado TINYINT(1) NOT NULL DEFAULT 0,
    modo VARCHAR(20) NULL, permissoes LONGTEXT NULL, modelo VARCHAR(60) NULL, esforco VARCHAR(10) NULL,
    orcamento_mensal_usd DECIMAL(10,2) NULL, ultima_atividade DATETIME NULL, ultimo_erro TEXT NULL,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, atualizado_por CHAR(36) NULL,
    PRIMARY KEY (confeitaria_id, agente)");

  $m->tabela('ia_tarefas', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL,
    agente VARCHAR(20) NOT NULL, origem VARCHAR(40) NOT NULL, tipo VARCHAR(40) NOT NULL, titulo VARCHAR(200) NOT NULL,
    dados LONGTEXT NULL, prioridade TINYINT NOT NULL DEFAULT 3, status VARCHAR(24) NOT NULL DEFAULT 'pendente',
    resumo TEXT NULL, resultado LONGTEXT NULL, erro TEXT NULL, pai_id CHAR(36) NULL, ocorrencia_id CHAR(36) NULL,
    revisada_por VARCHAR(20) NULL, parecer TEXT NULL, solicitada_por CHAR(36) NULL, tentativas TINYINT NOT NULL DEFAULT 0,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, iniciado_em DATETIME NULL, concluido_em DATETIME NULL,
    KEY iat_fila (status, prioridade, criado_em), KEY iat_conf (confeitaria_id, criado_em), KEY iat_ag (confeitaria_id, agente, status),
    CONSTRAINT ck_iat CHECK (status IN ('pendente','em_execucao','aguardando_auditoria','aguardando_admin','concluida','reprovada','falhou','cancelada'))");

  $m->tabela('ia_mensagens', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL,
    de_agente VARCHAR(20) NOT NULL, para_agente VARCHAR(20) NOT NULL, tipo VARCHAR(20) NOT NULL, conteudo TEXT NOT NULL,
    dados LONGTEXT NULL, tarefa_id CHAR(36) NULL, criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY iam_conf (confeitaria_id, id)");

  $m->tabela('ia_atividades', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL,
    agente VARCHAR(20) NOT NULL, acao VARCHAR(60) NOT NULL, detalhes TEXT NULL, decisao TINYINT(1) NOT NULL DEFAULT 0,
    tarefa_id CHAR(36) NULL, criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY iaa_conf (confeitaria_id, agente, id)");

  $m->tabela('ia_uso', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL,
    agente VARCHAR(20) NOT NULL, modelo VARCHAR(60) NOT NULL, tokens_entrada INT NOT NULL DEFAULT 0, tokens_saida INT NOT NULL DEFAULT 0,
    tokens_cache_leitura INT NOT NULL DEFAULT 0, tokens_cache_escrita INT NOT NULL DEFAULT 0, custo_usd DECIMAL(12,6) NOT NULL DEFAULT 0,
    tarefa_id CHAR(36) NULL, sucesso TINYINT(1) NOT NULL DEFAULT 1, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY iau_conf (confeitaria_id, criado_em)");

  $m->tabela('ia_chat', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL,
    usuario_id CHAR(36) NULL, autor VARCHAR(10) NOT NULL, texto TEXT NOT NULL, tarefas LONGTEXT NULL,
    criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), KEY iac_conf (confeitaria_id, id)");

  $m->tabela('ia_rascunhos_atendimento', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id CHAR(36) NOT NULL,
    atendimento_id CHAR(36) NOT NULL, mensagem_id CHAR(36) NOT NULL, texto TEXT NULL, classificacao VARCHAR(30) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pendente', motivo TEXT NULL, auditoria TEXT NULL, dados_usados LONGTEXT NULL,
    decidido_por CHAR(36) NULL, decidido_em DATETIME NULL, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY iar_msg (mensagem_id), KEY iar_conf (confeitaria_id, status, criado_em),
    CONSTRAINT ck_iar CHECK (status IN ('pendente','enviado','aprovado','rejeitado','escalado','bloqueado'))");

  $m->tabela('ia_erros', "id CHAR(36) NOT NULL PRIMARY KEY, confeitaria_id VARCHAR(36) NOT NULL DEFAULT '*',
    origem VARCHAR(12) NOT NULL, nivel VARCHAR(10) NOT NULL DEFAULT 'erro', assinatura CHAR(40) NOT NULL,
    mensagem TEXT NOT NULL, contexto TEXT NULL, rota VARCHAR(255) NULL, ocorrencias INT NOT NULL DEFAULT 1,
    primeiro_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ultimo_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(16) NOT NULL DEFAULT 'novo', tarefa_id CHAR(36) NULL,
    UNIQUE KEY iae_ass (assinatura), KEY iae_ult (status, ultimo_em)");

  $m->tabela('ia_metricas', "id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tipo VARCHAR(40) NOT NULL, valor DOUBLE NOT NULL,
    detalhe VARCHAR(255) NULL, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY iame (tipo, criado_em)");

  $m->tabela('ia_correcoes', "id CHAR(36) NOT NULL PRIMARY KEY, erro_id CHAR(36) NULL, tarefa_id CHAR(36) NULL,
    explicacao TEXT NULL, arquivos LONGTEXT NULL, status VARCHAR(24) NOT NULL DEFAULT 'proposta', validacao LONGTEXT NULL,
    parecer_auditoria TEXT NULL, criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, atualizado_em DATETIME NULL,
    KEY iacr (status, criado_em)");

  // Atendimento: quando a conversa é encaminhada para uma pessoa, a IA para de responder nela
  $m->coluna('atendimentos', 'ia_status', "VARCHAR(16) NULL");
  // Aparência padrão da confeitaria (tema dos novos usuários)
  $m->coluna('confeitarias', 'aparencia_padrao', 'TEXT NULL');
};
