<?php
/**
 * Migração 002 — Prompt Mestre Definitivo:
 *  - perfis cliente/funcionário, permissões configuráveis, auditoria;
 *  - ponto, banco de horas, recados e mensagens internas, metas de vendas;
 *  - PDV, cancelamentos, estoque de produtos prontos, solicitações;
 *  - loja do cliente (horários, cardápio do dia, frete, postagens, atendimento, pagamentos);
 *  - mão de obra nas fichas e marca dos ingredientes;
 *  - histórico de backups.
 * Somente acréscimos: nenhuma coluna ou tabela existente é removida.
 */
declare(strict_types=1);

return function (Migrador $m): void {
  $conf = 'confeitaria_id CHAR(36) NOT NULL';
  $fkConf = fn(string $n) => "CONSTRAINT `$n` FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE";

  // ------------------------------------------------------------ colunas novas em tabelas existentes
  $m->coluna('confeitarias', 'slug', 'VARCHAR(80) NULL');
  $m->coluna('confeitarias', 'permissoes_funcionario', 'LONGTEXT NULL');
  $m->coluna('confeitarias', 'custo_hora_mao_obra', 'DECIMAL(10,2) NOT NULL DEFAULT 0');
  $m->coluna('confeitarias', 'politica_estoque_pedido', "VARCHAR(20) NOT NULL DEFAULT 'baixar_na_entrega'");
  $m->coluna('confeitarias', 'formas_pagamento', 'LONGTEXT NULL');
  $m->coluna('confeitarias', 'chave_pix', 'VARCHAR(140) NULL');
  $m->coluna('confeitarias', 'loja_ativa', 'TINYINT(1) NOT NULL DEFAULT 0');
  $m->coluna('confeitarias', 'fechado_temporariamente', 'TINYINT(1) NOT NULL DEFAULT 0');
  $m->coluna('confeitarias', 'mensagem_fechado', 'VARCHAR(255) NULL');
  $m->coluna('confeitarias', 'tempo_base_preparo_min', 'INT NOT NULL DEFAULT 30');
  $m->coluna('confeitarias', 'retirada_disponivel', 'TINYINT(1) NOT NULL DEFAULT 1');
  $m->coluna('confeitarias', 'endereco_retirada', 'VARCHAR(255) NULL');
  $m->coluna('confeitarias', 'pedido_minimo', 'DECIMAL(14,2) NOT NULL DEFAULT 0');
  $m->coluna('confeitarias', 'taxas_fixas_padrao', 'DECIMAL(14,2) NOT NULL DEFAULT 0');
  // slug para o endereço da loja (/loja/slug): gerado a partir do nome para as contas existentes
  $st = $m->pdo->query('SELECT id, nome FROM confeitarias WHERE slug IS NULL');
  $up = $m->pdo->prepare('UPDATE confeitarias SET slug = ? WHERE id = ?');
  foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $c) $up->execute([gerarSlug($c['nome']) . '-' . substr($c['id'], 0, 6), $c['id']]);
  $m->indice('confeitarias', 'conf_slug_uk', 'UNIQUE KEY conf_slug_uk (slug)');

  $m->coluna('clientes', 'email', 'VARCHAR(190) NULL');
  $m->coluna('clientes', 'cep', 'VARCHAR(9) NULL');
  $m->coluna('clientes', 'endereco', 'VARCHAR(255) NULL');
  $m->coluna('clientes', 'numero', 'VARCHAR(20) NULL');
  $m->coluna('clientes', 'complemento', 'VARCHAR(120) NULL');
  $m->coluna('clientes', 'bairro', 'VARCHAR(120) NULL');
  $m->coluna('clientes', 'cidade', 'VARCHAR(120) NULL');
  $m->coluna('clientes', 'exclusao_solicitada_em', 'DATETIME NULL');
  $m->coluna('clientes', 'anonimizado_em', 'DATETIME NULL');

  $m->coluna('usuarios', 'cliente_id', 'CHAR(36) NULL');
  $m->coluna('usuarios', 'telefone', 'VARCHAR(40) NULL');
  $m->indice('usuarios', 'usu_cliente_uk', 'UNIQUE KEY usu_cliente_uk (cliente_id)');
  $m->chaveEstrangeira('usuarios', 'fk_usu_cli', 'FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL');
  $m->trocarCheck('usuarios', 'ck_usu_papel', "papel IN ('admin','operador','visualizador','cliente')");

  // "aguardando_confirmacao" tem 22 letras: amplia as colunas de status
  $m->ampliarColuna('pedidos', 'status', 30, "VARCHAR(30) NOT NULL DEFAULT 'recebido'");
  $m->ampliarColuna('historico_pedidos', 'status_anterior', 30, 'VARCHAR(30) NULL');
  $m->ampliarColuna('historico_pedidos', 'status_novo', 30, 'VARCHAR(30) NOT NULL');
  $m->coluna('pedidos', 'vendedor_id', 'CHAR(36) NULL');
  $m->coluna('pedidos', 'estoque_status', "VARCHAR(12) NOT NULL DEFAULT 'nenhum'");
  $m->coluna('pedidos', 'previsao_pronto_em', 'DATETIME NULL');
  $m->coluna('pedidos', 'regiao_entrega_id', 'CHAR(36) NULL');
  $m->coluna('pedidos', 'cancelado_em', 'DATETIME NULL');
  $m->coluna('pedidos', 'chave_idempotencia', 'CHAR(36) NULL');
  $m->indice('pedidos', 'ped_idem_uk', 'UNIQUE KEY ped_idem_uk (confeitaria_id, chave_idempotencia)');
  $m->chaveEstrangeira('pedidos', 'fk_ped_vend', 'FOREIGN KEY (vendedor_id) REFERENCES usuarios(id) ON DELETE SET NULL');
  $m->indice('pedidos', 'ped_vendedor_idx', 'KEY ped_vendedor_idx (confeitaria_id, vendedor_id, data)');
  // Pedidos já entregues já tiveram o estoque pronto baixado (regra anterior): marca para não baixar de novo
  $m->sql("UPDATE pedidos SET estoque_status = 'baixado' WHERE status = 'entregue' AND estoque_status = 'nenhum'");
  $m->trocarCheck('pedidos', 'ck_ped', "taxa_entrega >= 0 AND desconto >= 0
    AND status IN ('recebido','aguardando_confirmacao','confirmado','em_producao','pronto','saiu_entrega','entregue','cancelado')
    AND estoque_status IN ('nenhum','reservado','baixado')");

  $m->coluna('produtos', 'estoque_minimo', 'DECIMAL(14,3) NOT NULL DEFAULT 0');
  $m->coluna('produtos', 'ingredientes_texto', 'TEXT NULL');
  $m->coluna('ingredientes', 'marca', 'VARCHAR(120) NULL');
  $m->coluna('receitas', 'custo_mao_obra', 'DECIMAL(14,4) NOT NULL DEFAULT 0');

  // ------------------------------------------------------------ auditoria
  $m->tabela('auditoria', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, usuario_id CHAR(36) NULL,
    acao VARCHAR(60) NOT NULL, entidade VARCHAR(60) NOT NULL, entidade_id CHAR(36) NULL,
    justificativa TEXT NULL, dados LONGTEXT NULL, ip VARCHAR(45) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY aud_conf_idx (confeitaria_id, created_at), KEY aud_ent_idx (entidade, entidade_id),
    {$fkConf('fk_aud_conf')}, CONSTRAINT fk_aud_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL");

  // ------------------------------------------------------------ equipe
  $m->tabela('perfis_funcionario', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, usuario_id CHAR(36) NOT NULL,
    cargo VARCHAR(80) NULL, jornada_diaria_min INT NOT NULL DEFAULT 480, dias_trabalho VARCHAR(20) NOT NULL DEFAULT '1,2,3,4,5',
    hora_entrada TIME NULL, tolerancia_min INT NOT NULL DEFAULT 10, data_admissao DATE NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY pf_usu_uk (usuario_id), {$fkConf('fk_pf_conf')},
    CONSTRAINT fk_pf_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT ck_pf CHECK (jornada_diaria_min BETWEEN 0 AND 1440 AND tolerancia_min BETWEEN 0 AND 240)");

  $m->tabela('registros_ponto', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, usuario_id CHAR(36) NOT NULL,
    tipo VARCHAR(20) NOT NULL, registrado_em DATETIME NOT NULL, data DATE NOT NULL,
    origem VARCHAR(20) NOT NULL DEFAULT 'funcionario', anulado TINYINT(1) NOT NULL DEFAULT 0,
    substitui_id CHAR(36) NULL, corrigido_por CHAR(36) NULL, justificativa TEXT NULL, ip VARCHAR(45) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY rp_usu_idx (confeitaria_id, usuario_id, data), {$fkConf('fk_rp_conf')},
    CONSTRAINT fk_rp_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_rp_cor FOREIGN KEY (corrigido_por) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_rp CHECK (tipo IN ('entrada','saida_intervalo','retorno_intervalo','saida') AND origem IN ('funcionario','correcao_admin'))");

  $m->tabela('ajustes_banco_horas', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, usuario_id CHAR(36) NOT NULL,
    data DATE NOT NULL, minutos INT NOT NULL, justificativa TEXT NOT NULL, admin_id CHAR(36) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY abh_usu_idx (confeitaria_id, usuario_id, data), {$fkConf('fk_abh_conf')},
    CONSTRAINT fk_abh_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_abh_adm FOREIGN KEY (admin_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_abh CHECK (minutos <> 0)");

  // Recados (avisos) e mensagens internas: só o administrador envia; destinatário nulo = toda a equipe
  $m->tabela('recados', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, tipo VARCHAR(10) NOT NULL DEFAULT 'aviso',
    autor_id CHAR(36) NULL, destinatario_id CHAR(36) NULL, titulo VARCHAR(160) NULL, texto TEXT NOT NULL,
    importante TINYINT(1) NOT NULL DEFAULT 0, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY rec_conf_idx (confeitaria_id, tipo, created_at), {$fkConf('fk_recd_conf')},
    CONSTRAINT fk_recd_aut FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT fk_recd_dest FOREIGN KEY (destinatario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT ck_recd CHECK (tipo IN ('aviso','mensagem'))");
  $m->tabela('recados_lidos', "recado_id CHAR(36) NOT NULL, usuario_id CHAR(36) NOT NULL,
    lido_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (recado_id, usuario_id),
    CONSTRAINT fk_rl_rec FOREIGN KEY (recado_id) REFERENCES recados(id) ON DELETE CASCADE,
    CONSTRAINT fk_rl_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE");

  $m->tabela('metas_vendas', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, usuario_id CHAR(36) NULL,
    periodo VARCHAR(10) NOT NULL, valor DECIMAL(14,2) NOT NULL, ativo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY mv_idx (confeitaria_id, periodo), {$fkConf('fk_mv_conf')},
    CONSTRAINT fk_mv_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT ck_mv CHECK (periodo IN ('diaria','mensal') AND valor > 0)");

  // ------------------------------------------------------------ vendas, cancelamentos, estoque de produtos
  $m->tabela('cancelamentos', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, pedido_id CHAR(36) NOT NULL,
    usuario_id CHAR(36) NULL, autorizado_por CHAR(36) NULL, motivo TEXT NOT NULL,
    valor_original DECIMAL(14,2) NOT NULL, valor_estornado DECIMAL(14,2) NOT NULL DEFAULT 0,
    devolveu_estoque TINYINT(1) NOT NULL DEFAULT 0, itens LONGTEXT NULL, status_anterior VARCHAR(30) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY can_ped_uk (pedido_id), KEY can_conf_idx (confeitaria_id, created_at), {$fkConf('fk_can_conf')},
    CONSTRAINT fk_can_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE RESTRICT,
    CONSTRAINT fk_can_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT fk_can_aut FOREIGN KEY (autorizado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_can CHECK (valor_estornado >= 0 AND valor_estornado <= valor_original)");

  $m->tabela('movimentacoes_produtos', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, produto_id CHAR(36) NOT NULL,
    tipo VARCHAR(20) NOT NULL, quantidade DECIMAL(14,3) NOT NULL, saldo_apos DECIMAL(14,3) NOT NULL,
    pedido_id CHAR(36) NULL, producao_id CHAR(36) NULL, usuario_id CHAR(36) NULL, motivo TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY mp_prod_idx (confeitaria_id, produto_id, created_at), KEY mp_ped_idx (pedido_id), {$fkConf('fk_mp_conf')},
    CONSTRAINT fk_mp_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
    CONSTRAINT fk_mp_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE SET NULL,
    CONSTRAINT fk_mp_prd FOREIGN KEY (producao_id) REFERENCES producoes(id) ON DELETE SET NULL,
    CONSTRAINT fk_mp_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_mp CHECK (tipo IN ('producao','venda','reserva','devolucao','perda','avaria','ajuste','reposicao'))");

  $m->tabela('solicitacoes', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, tipo VARCHAR(20) NOT NULL,
    solicitante_id CHAR(36) NULL, dados LONGTEXT NULL, motivo TEXT NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pendente',
    decidido_por CHAR(36) NULL, decidido_em DATETIME NULL, observacao_decisao TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY sol_idx (confeitaria_id, status, created_at), {$fkConf('fk_sol_conf')},
    CONSTRAINT fk_sol_usu FOREIGN KEY (solicitante_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT fk_sol_dec FOREIGN KEY (decidido_por) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_sol CHECK (tipo IN ('ajuste_estoque','reposicao') AND status IN ('pendente','aprovada','recusada','atendida'))");

  // ------------------------------------------------------------ loja
  $m->tabela('horarios_funcionamento', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, dia_semana TINYINT NOT NULL,
    abre TIME NOT NULL, fecha TIME NOT NULL,
    UNIQUE KEY hf_uk (confeitaria_id, dia_semana, abre), {$fkConf('fk_hf_conf')},
    CONSTRAINT ck_hf CHECK (dia_semana BETWEEN 0 AND 6 AND fecha > abre)");
  $m->tabela('excecoes_funcionamento', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, data DATE NOT NULL,
    fechado TINYINT(1) NOT NULL DEFAULT 1, abre TIME NULL, fecha TIME NULL, descricao VARCHAR(160) NULL,
    UNIQUE KEY ef_uk (confeitaria_id, data), {$fkConf('fk_ef_conf')},
    CONSTRAINT ck_ef CHECK (fechado = 1 OR (abre IS NOT NULL AND fecha IS NOT NULL AND fecha > abre))");
  $m->tabela('cardapio_dia', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, data DATE NOT NULL, produto_id CHAR(36) NOT NULL,
    quantidade_disponivel DECIMAL(14,3) NULL, preco_especial DECIMAL(14,2) NULL, especial TINYINT(1) NOT NULL DEFAULT 0,
    ordem INT NOT NULL DEFAULT 0,
    UNIQUE KEY cd_uk (confeitaria_id, data, produto_id), {$fkConf('fk_cd_conf')},
    CONSTRAINT fk_cd_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
    CONSTRAINT ck_cd CHECK ((quantidade_disponivel IS NULL OR quantidade_disponivel >= 0) AND (preco_especial IS NULL OR preco_especial >= 0))");
  $m->tabela('regioes_entrega', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, nome VARCHAR(120) NOT NULL,
    cep_inicio CHAR(8) NULL, cep_fim CHAR(8) NULL, bairros TEXT NULL, taxa DECIMAL(14,2) NOT NULL DEFAULT 0,
    prazo_min INT NOT NULL DEFAULT 60, pedido_minimo DECIMAL(14,2) NOT NULL DEFAULT 0, ativo TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, {$fkConf('fk_re_conf')},
    CONSTRAINT ck_re CHECK (taxa >= 0 AND prazo_min >= 0 AND pedido_minimo >= 0)");
  $m->chaveEstrangeira('pedidos', 'fk_ped_reg', 'FOREIGN KEY (regiao_entrega_id) REFERENCES regioes_entrega(id) ON DELETE SET NULL');
  $m->tabela('postagens', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, titulo VARCHAR(160) NOT NULL, texto TEXT NOT NULL,
    imagem_url VARCHAR(500) NULL, publicado TINYINT(1) NOT NULL DEFAULT 0, fixado TINYINT(1) NOT NULL DEFAULT 0,
    autor_id CHAR(36) NULL, publicado_em DATETIME NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY pos_idx (confeitaria_id, publicado, publicado_em), {$fkConf('fk_pos_conf')},
    CONSTRAINT fk_pos_aut FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE SET NULL");
  $m->tabela('atendimentos', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, cliente_id CHAR(36) NOT NULL,
    assunto VARCHAR(160) NOT NULL, pedido_id CHAR(36) NULL, status VARCHAR(12) NOT NULL DEFAULT 'aberto',
    ultima_mensagem_em DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY at_idx (confeitaria_id, status, ultima_mensagem_em), {$fkConf('fk_at_conf')},
    CONSTRAINT fk_at_cli FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
    CONSTRAINT fk_at_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE SET NULL,
    CONSTRAINT ck_at CHECK (status IN ('aberto','encerrado'))");
  $m->tabela('mensagens_atendimento', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, atendimento_id CHAR(36) NOT NULL,
    autor_tipo VARCHAR(10) NOT NULL, autor_id CHAR(36) NULL, texto TEXT NOT NULL,
    lida_cliente TINYINT(1) NOT NULL DEFAULT 0, lida_equipe TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    KEY ma_idx (atendimento_id, created_at), {$fkConf('fk_ma_conf')},
    CONSTRAINT fk_ma_at FOREIGN KEY (atendimento_id) REFERENCES atendimentos(id) ON DELETE CASCADE,
    CONSTRAINT fk_ma_usu FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_ma CHECK (autor_tipo IN ('cliente','equipe','sistema'))");
  $m->tabela('pagamentos', "id CHAR(36) NOT NULL PRIMARY KEY, $conf, pedido_id CHAR(36) NOT NULL,
    provedor VARCHAR(40) NOT NULL, metodo VARCHAR(30) NOT NULL, valor DECIMAL(14,2) NOT NULL,
    status VARCHAR(12) NOT NULL, referencia_externa VARCHAR(120) NULL, confirmado_por CHAR(36) NULL, payload LONGTEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY pag_ref_uk (provedor, referencia_externa), KEY pag_ped_idx (pedido_id), {$fkConf('fk_pag_conf')},
    CONSTRAINT fk_pag_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pag_usu FOREIGN KEY (confirmado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT ck_pag CHECK (valor >= 0 AND status IN ('pendente','aprovado','recusado','estornado'))");

  // ------------------------------------------------------------ backups (da instalação inteira)
  $m->tabela('backups', ddlBackups());
};

