-- =====================================================================
-- VIVER DE CONFEITARIA — Esquema MySQL / MariaDB (XAMPP)
-- Valores monetários: DECIMAL (precisão exata). Datas/horas: UTC.
-- Multiempresa: toda tabela de negócio tem confeitaria_id; a API PHP
-- filtra SEMPRE por confeitaria_id da sessão (isolamento entre contas).
-- =====================================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS confeitarias (
  id CHAR(36) NOT NULL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  slogan VARCHAR(255) NULL,
  cor_primaria VARCHAR(7) NOT NULL DEFAULT '#C98591',
  logo_url VARCHAR(500) NULL,
  whatsapp VARCHAR(40) NULL,
  instagram VARCHAR(80) NULL,
  saldo_inicial DECIMAL(14,2) NOT NULL DEFAULT 0,
  meta_margem_contribuicao DECIMAL(6,4) NOT NULL DEFAULT 0.30,
  taxa_plataforma_padrao DECIMAL(6,4) NOT NULL DEFAULT 0,
  taxa_pagamento_padrao DECIMAL(6,4) NOT NULL DEFAULT 0,
  imposto_percentual DECIMAL(6,4) NOT NULL DEFAULT 0,
  dia_fechamento_semanal INT NOT NULL DEFAULT 0,
  relatorio_automatico TINYINT(1) NOT NULL DEFAULT 1,
  dias_alerta_validade INT NOT NULL DEFAULT 7,
  onboarding_etapa INT NOT NULL DEFAULT 0,
  onboarding_concluido TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_conf_dia CHECK (dia_fechamento_semanal BETWEEN 0 AND 6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  papel VARCHAR(20) NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  preferencias LONGTEXT NULL,
  ultimo_acesso DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY usuarios_email_uk (email),
  CONSTRAINT fk_usu_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT ck_usu_papel CHECK (papel IN ('admin','operador','visualizador'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tokens_recuperacao (
  id CHAR(36) NOT NULL PRIMARY KEY,
  usuario_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expira_em DATETIME NOT NULL,
  usado TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (token_hash),
  CONSTRAINT fk_tok_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Limite de tentativas (login, cadastro, recuperação) — proteção contra força bruta
CREATE TABLE IF NOT EXISTS tentativas_acesso (
  chave VARCHAR(255) NOT NULL PRIMARY KEY,
  n INT NOT NULL DEFAULT 0,
  ate DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sistema (
  chave VARCHAR(60) NOT NULL PRIMARY KEY,
  valor VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- cadastros base
CREATE TABLE IF NOT EXISTS categorias (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(80) NOT NULL,
  tipo VARCHAR(20) NOT NULL,
  grupo VARCHAR(20) NOT NULL DEFAULT 'fixo',
  ordem INT NOT NULL DEFAULT 0,
  UNIQUE KEY cat_uk (confeitaria_id, tipo, nome),
  CONSTRAINT fk_cat_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT ck_cat_tipo CHECK (tipo IN ('produto','ingrediente','despesa','receita')),
  CONSTRAINT ck_cat_grupo CHECK (grupo IN ('fixo','estoque','investimento','imposto','deducao','venda','outra','-'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS unidades (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  sigla VARCHAR(10) NOT NULL,
  nome VARCHAR(40) NOT NULL,
  base VARCHAR(3) NOT NULL,
  fator DECIMAL(14,6) NOT NULL,
  UNIQUE KEY uni_uk (confeitaria_id, sigla),
  CONSTRAINT fk_uni_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT ck_uni CHECK (base IN ('g','ml','un') AND fator > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fornecedores (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  empresa VARCHAR(255) NULL,
  contato VARCHAR(255) NULL,
  telefone VARCHAR(60) NULL,
  email VARCHAR(190) NULL,
  endereco TEXT NULL,
  produtos_fornecidos TEXT NULL,
  observacoes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_for_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ingredientes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  tipo VARCHAR(20) NOT NULL DEFAULT 'ingrediente',
  categoria VARCHAR(120) NULL,
  unidade VARCHAR(3) NOT NULL,
  quantidade_atual DECIMAL(14,3) NOT NULL DEFAULT 0,
  quantidade_minima DECIMAL(14,3) NOT NULL DEFAULT 0,
  preco_compra DECIMAL(14,4) NOT NULL DEFAULT 0,
  quantidade_compra DECIMAL(14,3) NOT NULL DEFAULT 1,
  fornecedor_id CHAR(36) NULL,
  data_compra DATE NULL,
  data_validade DATE NULL,
  lote VARCHAR(120) NULL,
  local_armazenamento VARCHAR(255) NULL,
  alergenicos VARCHAR(255) NULL,
  exemplo TINYINT(1) NOT NULL DEFAULT 0,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (confeitaria_id),
  CONSTRAINT fk_ing_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ing_for FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE SET NULL,
  CONSTRAINT ck_ing CHECK (tipo IN ('ingrediente','embalagem','etiqueta','material') AND unidade IN ('g','ml','un') AND preco_compra >= 0 AND quantidade_compra > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- financeiro
CREATE TABLE IF NOT EXISTS orcamento_itens (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  descricao VARCHAR(120) NOT NULL,
  valor_planejado DECIMAL(14,2) NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_orc_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT ck_orc CHECK (valor_planejado >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS compras (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  fornecedor_id CHAR(36) NULL,
  data DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'realizada',
  valor_total DECIMAL(14,2) NOT NULL DEFAULT 0,
  forma_pagamento VARCHAR(60) NULL,
  pago TINYINT(1) NOT NULL DEFAULT 0,
  despesa_id CHAR(36) NULL,
  orcamento_item_id CHAR(36) NULL,
  observacoes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (confeitaria_id, data),
  CONSTRAINT fk_com_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_com_for FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE SET NULL,
  CONSTRAINT fk_com_orc FOREIGN KEY (orcamento_item_id) REFERENCES orcamento_itens(id) ON DELETE SET NULL,
  CONSTRAINT ck_com CHECK (status IN ('planejada','realizada','cancelada'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS despesas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  descricao VARCHAR(200) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  valor DECIMAL(14,2) NOT NULL,
  data_vencimento DATE NOT NULL,
  data_pagamento DATE NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pendente',
  forma_pagamento VARCHAR(60) NULL,
  fornecedor_id CHAR(36) NULL,
  comprovante_url VARCHAR(500) NULL,
  recorrencia VARCHAR(10) NOT NULL DEFAULT 'nenhuma',
  recorrencia_origem_id CHAR(36) NULL,
  orcamento_item_id CHAR(36) NULL,
  compra_id CHAR(36) NULL,
  observacoes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (confeitaria_id, data_vencimento),
  CONSTRAINT fk_des_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_des_for FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE SET NULL,
  CONSTRAINT fk_des_rec FOREIGN KEY (recorrencia_origem_id) REFERENCES despesas(id) ON DELETE SET NULL,
  CONSTRAINT fk_des_orc FOREIGN KEY (orcamento_item_id) REFERENCES orcamento_itens(id) ON DELETE SET NULL,
  CONSTRAINT fk_des_com FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE SET NULL,
  CONSTRAINT ck_des CHECK (valor >= 0 AND status IN ('pendente','pago','atrasado','cancelado') AND recorrencia IN ('nenhuma','semanal','mensal','anual'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lotes_estoque (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  ingrediente_id CHAR(36) NOT NULL,
  lote VARCHAR(120) NULL,
  fornecedor_id CHAR(36) NULL,
  quantidade_inicial DECIMAL(14,3) NOT NULL,
  quantidade_atual DECIMAL(14,3) NOT NULL,
  data_compra DATE NULL,
  data_validade DATE NULL,
  compra_id CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (ingrediente_id),
  CONSTRAINT fk_lot_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_lot_ing FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_lot_for FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE SET NULL,
  CONSTRAINT fk_lot_com FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historico_precos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  ingrediente_id CHAR(36) NOT NULL,
  fornecedor_id CHAR(36) NULL,
  preco DECIMAL(14,4) NOT NULL,
  quantidade DECIMAL(14,3) NOT NULL,
  data DATE NOT NULL,
  origem VARCHAR(20) NOT NULL DEFAULT 'cotacao',
  observacoes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (ingrediente_id, data),
  CONSTRAINT fk_hp_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_hp_ing FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_hp_for FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id) ON DELETE SET NULL,
  CONSTRAINT ck_hp CHECK (preco >= 0 AND quantidade > 0 AND origem IN ('cotacao','compra','cadastro'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS itens_compra (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  compra_id CHAR(36) NOT NULL,
  ingrediente_id CHAR(36) NOT NULL,
  quantidade DECIMAL(14,3) NOT NULL,
  valor_total DECIMAL(14,2) NOT NULL,
  lote VARCHAR(120) NULL,
  data_validade DATE NULL,
  CONSTRAINT fk_ic_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ic_com FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE CASCADE,
  CONSTRAINT fk_ic_ing FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id) ON DELETE RESTRICT,
  CONSTRAINT ck_ic CHECK (quantidade > 0 AND valor_total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- produtos e fichas técnicas
CREATE TABLE IF NOT EXISTS produtos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  codigo VARCHAR(40) NULL,
  categoria_id CHAR(36) NULL,
  descricao TEXT NULL,
  foto_url VARCHAR(500) NULL,
  peso VARCHAR(60) NULL,
  tamanho VARCHAR(60) NULL,
  quantidade_embalagem INT NOT NULL DEFAULT 1,
  receita_id CHAR(36) NULL,
  custo_unitario DECIMAL(14,4) NOT NULL DEFAULT 0,
  preco_venda DECIMAL(14,2) NOT NULL DEFAULT 0,
  preco_promocional DECIMAL(14,2) NULL,
  tempo_producao_min INT NULL,
  validade_descricao TEXT NULL,
  conservacao TEXT NULL,
  disponibilidade TEXT NULL,
  opcoes_personalizacao TEXT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'em_desenvolvimento',
  destaque TINYINT(1) NOT NULL DEFAULT 0,
  estoque_pronto DECIMAL(14,3) NOT NULL DEFAULT 0,
  ordem INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY prod_codigo_uk (confeitaria_id, codigo),
  CONSTRAINT fk_pro_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_pro_cat FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE SET NULL,
  CONSTRAINT ck_pro CHECK (quantidade_embalagem > 0 AND preco_venda >= 0 AND status IN ('ativo','inativo','em_desenvolvimento','esgotado'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receitas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(160) NOT NULL,
  produto_id CHAR(36) NULL,
  categoria VARCHAR(120) NULL,
  rendimento DECIMAL(14,3) NOT NULL,
  peso_porcao VARCHAR(60) NULL,
  tempo_preparo_min INT NULL,
  perda_percentual DECIMAL(6,4) NOT NULL DEFAULT 0,
  instrucoes TEXT NULL,
  observacoes TEXT NULL,
  custo_ingredientes DECIMAL(14,4) NOT NULL DEFAULT 0,
  custo_embalagens DECIMAL(14,4) NOT NULL DEFAULT 0,
  custo_outros DECIMAL(14,4) NOT NULL DEFAULT 0,
  custo_total DECIMAL(14,4) NOT NULL DEFAULT 0,
  custo_unitario DECIMAL(14,4) NOT NULL DEFAULT 0,
  exemplo TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rec_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL,
  CONSTRAINT ck_rec CHECK (rendimento > 0 AND perda_percentual >= 0 AND perda_percentual < 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE produtos ADD CONSTRAINT fk_pro_rec FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS itens_receita (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  receita_id CHAR(36) NOT NULL,
  ingrediente_id CHAR(36) NOT NULL,
  quantidade DECIMAL(14,3) NOT NULL,
  por_unidade TINYINT(1) NOT NULL DEFAULT 0,
  ordem INT NOT NULL DEFAULT 0,
  KEY (receita_id),
  CONSTRAINT fk_ir_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ir_rec FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE CASCADE,
  CONSTRAINT fk_ir_ing FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id) ON DELETE RESTRICT,
  CONSTRAINT ck_ir CHECK (quantidade > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS custos_receita (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  receita_id CHAR(36) NOT NULL,
  descricao VARCHAR(160) NOT NULL,
  valor DECIMAL(14,4) NOT NULL,
  por_unidade TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_cr_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_cr_rec FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE CASCADE,
  CONSTRAINT ck_cr CHECK (valor >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historico_receitas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  receita_id CHAR(36) NOT NULL,
  data DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  motivo VARCHAR(160) NOT NULL DEFAULT 'edicao',
  itens_anteriores LONGTEXT NULL,
  itens_novos LONGTEXT NULL,
  custo_anterior DECIMAL(14,4) NULL,
  custo_novo DECIMAL(14,4) NULL,
  custo_unitario_anterior DECIMAL(14,4) NULL,
  custo_unitario_novo DECIMAL(14,4) NULL,
  usuario_id CHAR(36) NULL,
  KEY (receita_id),
  CONSTRAINT fk_hr_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_hr_rec FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE CASCADE,
  CONSTRAINT fk_hr_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- produção
CREATE TABLE IF NOT EXISTS producoes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  receita_id CHAR(36) NOT NULL,
  produto_id CHAR(36) NULL,
  data_planejada DATE NOT NULL,
  lotes DECIMAL(10,3) NOT NULL DEFAULT 1,
  quantidade_planejada DECIMAL(14,3) NOT NULL,
  quantidade_real DECIMAL(14,3) NULL,
  perdas DECIMAL(14,3) NOT NULL DEFAULT 0,
  responsavel VARCHAR(120) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'planejada',
  inicio_em DATETIME NULL,
  conclusao_em DATETIME NULL,
  custo_real DECIMAL(14,4) NULL,
  observacoes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (confeitaria_id, data_planejada),
  CONSTRAINT fk_prd_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_prd_rec FOREIGN KEY (receita_id) REFERENCES receitas(id) ON DELETE RESTRICT,
  CONSTRAINT fk_prd_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL,
  CONSTRAINT ck_prd CHECK (lotes > 0 AND status IN ('planejada','em_andamento','concluida','cancelada'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  ingrediente_id CHAR(36) NOT NULL,
  lote_id CHAR(36) NULL,
  tipo VARCHAR(20) NOT NULL,
  quantidade DECIMAL(14,3) NOT NULL,
  custo_unitario DECIMAL(14,6) NULL,
  data DATE NOT NULL,
  compra_id CHAR(36) NULL,
  producao_id CHAR(36) NULL,
  usuario_id CHAR(36) NULL,
  observacoes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (ingrediente_id, data),
  KEY (confeitaria_id, data),
  CONSTRAINT fk_mov_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_mov_ing FOREIGN KEY (ingrediente_id) REFERENCES ingredientes(id) ON DELETE CASCADE,
  CONSTRAINT fk_mov_lot FOREIGN KEY (lote_id) REFERENCES lotes_estoque(id) ON DELETE SET NULL,
  CONSTRAINT fk_mov_com FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE SET NULL,
  CONSTRAINT fk_mov_prd FOREIGN KEY (producao_id) REFERENCES producoes(id) ON DELETE SET NULL,
  CONSTRAINT fk_mov_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  CONSTRAINT ck_mov CHECK (tipo IN ('entrada','saida_producao','perda','descarte','ajuste'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- comercial
CREATE TABLE IF NOT EXISTS clientes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  telefone VARCHAR(60) NULL,
  instagram VARCHAR(80) NULL,
  regiao VARCHAR(120) NULL,
  preferencias TEXT NULL,
  observacoes TEXT NULL,
  consentimento_contato TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cli_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campanhas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  tipo VARCHAR(30) NOT NULL,
  descricao TEXT NULL,
  data_inicio DATE NULL,
  data_fim DATE NULL,
  produto_id CHAR(36) NULL,
  desconto_percentual DECIMAL(6,4) NOT NULL DEFAULT 0,
  investimento DECIMAL(14,2) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'planejada',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cam_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_cam_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL,
  CONSTRAINT ck_cam CHECK (desconto_percentual >= 0 AND desconto_percentual < 1
    AND tipo IN ('inauguracao','combo','sazonal','data_comemorativa','recompra','fidelizacao','promocao')
    AND status IN ('planejada','ativa','encerrada','cancelada'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pedidos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  numero INT NOT NULL,
  cliente_id CHAR(36) NULL,
  campanha_id CHAR(36) NULL,
  data DATE NOT NULL,
  horario TIME NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'recebido',
  canal VARCHAR(40) NOT NULL DEFAULT 'whatsapp',
  forma_pagamento VARCHAR(60) NULL,
  pago TINYINT(1) NOT NULL DEFAULT 0,
  entrega TINYINT(1) NOT NULL DEFAULT 1,
  endereco_entrega TEXT NULL,
  taxa_entrega DECIMAL(14,2) NOT NULL DEFAULT 0,
  desconto DECIMAL(14,2) NOT NULL DEFAULT 0,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  total DECIMAL(14,2) NOT NULL DEFAULT 0,
  taxa_plataforma_percentual DECIMAL(6,4) NOT NULL DEFAULT 0,
  taxa_pagamento_percentual DECIMAL(6,4) NOT NULL DEFAULT 0,
  valor_taxas DECIMAL(14,2) NOT NULL DEFAULT 0,
  custo_produtos DECIMAL(14,4) NOT NULL DEFAULT 0,
  observacoes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY ped_num_uk (confeitaria_id, numero),
  KEY (confeitaria_id, data),
  KEY (confeitaria_id, status),
  CONSTRAINT fk_ped_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ped_cli FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL,
  CONSTRAINT fk_ped_cam FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE SET NULL,
  CONSTRAINT ck_ped CHECK (taxa_entrega >= 0 AND desconto >= 0
    AND status IN ('recebido','confirmado','em_producao','pronto','saiu_entrega','entregue','cancelado'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS itens_pedido (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  pedido_id CHAR(36) NOT NULL,
  produto_id CHAR(36) NULL,
  descricao VARCHAR(200) NOT NULL,
  quantidade DECIMAL(14,3) NOT NULL,
  preco_unitario DECIMAL(14,2) NOT NULL,
  custo_unitario DECIMAL(14,4) NOT NULL DEFAULT 0,
  subtotal DECIMAL(14,2) NOT NULL,
  KEY (pedido_id),
  CONSTRAINT fk_ip_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ip_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  CONSTRAINT fk_ip_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL,
  CONSTRAINT ck_ip CHECK (quantidade > 0 AND preco_unitario >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historico_pedidos (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  pedido_id CHAR(36) NOT NULL,
  status_anterior VARCHAR(20) NULL,
  status_novo VARCHAR(20) NOT NULL,
  descricao VARCHAR(255) NULL,
  usuario_id CHAR(36) NULL,
  data DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_hpe_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_hpe_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  CONSTRAINT fk_hpe_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS entradas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  descricao VARCHAR(200) NOT NULL,
  categoria VARCHAR(80) NOT NULL,
  valor DECIMAL(14,2) NOT NULL,
  data DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'recebido',
  forma_pagamento VARCHAR(60) NULL,
  canal VARCHAR(40) NULL,
  pedido_id CHAR(36) NULL,
  automatica TINYINT(1) NOT NULL DEFAULT 0,
  observacoes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (confeitaria_id, data),
  CONSTRAINT fk_ent_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_ent_ped FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE SET NULL,
  CONSTRAINT ck_ent CHECK (valor >= 0 AND status IN ('recebido','a_receber','cancelado'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- marketing
CREATE TABLE IF NOT EXISTS publicacoes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  tema VARCHAR(200) NOT NULL,
  data DATE NOT NULL,
  plataforma VARCHAR(40) NOT NULL DEFAULT 'instagram',
  formato VARCHAR(20) NOT NULL DEFAULT 'post',
  legenda TEXT NULL,
  imagem_url VARCHAR(500) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ideia',
  objetivo VARCHAR(255) NULL,
  campanha_id CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_pub_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_pub_cam FOREIGN KEY (campanha_id) REFERENCES campanhas(id) ON DELETE SET NULL,
  CONSTRAINT ck_pub CHECK (formato IN ('post','story','reel','foto_produto','promocao','bastidores','depoimento')
    AND status IN ('ideia','em_producao','agendado','publicado'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- metas
CREATE TABLE IF NOT EXISTS metas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  tipo VARCHAR(30) NOT NULL,
  produto_id CHAR(36) NULL,
  valor_alvo DECIMAL(14,2) NOT NULL,
  valor_manual DECIMAL(14,2) NULL,
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  observacoes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_met_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_met_pro FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL,
  CONSTRAINT ck_met CHECK (valor_alvo >= 0 AND data_fim >= data_inicio
    AND tipo IN ('faturamento','pedidos','quantidade_produto','ticket_medio','clientes_recorrentes','clientes_novos','desperdicio','margem','manual'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- escola
CREATE TABLE IF NOT EXISTS aulas (
  id VARCHAR(10) NOT NULL PRIMARY KEY,
  modulo INT NOT NULL,
  modulo_titulo VARCHAR(160) NOT NULL,
  ordem INT NOT NULL,
  titulo VARCHAR(200) NOT NULL,
  objetivo TEXT NOT NULL,
  explicacao TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  exemplos TEXT NOT NULL,
  atividade TEXT NOT NULL,
  checklist LONGTEXT NOT NULL,
  link_modulo VARCHAR(120) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS progresso_aulas (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  aula_id VARCHAR(10) NOT NULL,
  concluida TINYINT(1) NOT NULL DEFAULT 0,
  checklist_marcado LONGTEXT NULL,
  anotacoes TEXT NULL,
  concluida_em DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY prog_uk (usuario_id, aula_id),
  CONSTRAINT fk_prg_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_prg_usu FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_prg_aul FOREIGN KEY (aula_id) REFERENCES aulas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- segurança alimentar
CREATE TABLE IF NOT EXISTS registros_seguranca (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  tipo VARCHAR(20) NOT NULL,
  data DATE NOT NULL,
  responsavel VARCHAR(120) NULL,
  itens LONGTEXT NULL,
  temperatura DECIMAL(6,2) NULL,
  observacoes TEXT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_seg_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT ck_seg CHECK (tipo IN ('higienizacao','validade','temperatura','producao'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- relatórios
CREATE TABLE IF NOT EXISTS relatorios (
  id CHAR(36) NOT NULL PRIMARY KEY,
  confeitaria_id CHAR(36) NOT NULL,
  tipo VARCHAR(20) NOT NULL,
  periodo_inicio DATE NOT NULL,
  periodo_fim DATE NOT NULL,
  dados LONGTEXT NOT NULL,
  faturamento DECIMAL(14,2) NULL,
  pedidos INT NULL,
  automatico TINYINT(1) NOT NULL DEFAULT 0,
  gerado_por CHAR(36) NULL,
  gerado_em DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  KEY (confeitaria_id, tipo, periodo_inicio),
  CONSTRAINT fk_rel_conf FOREIGN KEY (confeitaria_id) REFERENCES confeitarias(id) ON DELETE CASCADE,
  CONSTRAINT fk_rel_usu FOREIGN KEY (gerado_por) REFERENCES usuarios(id) ON DELETE SET NULL,
  CONSTRAINT ck_rel CHECK (tipo IN ('semanal','mensal','personalizado'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- Vendas realizadas: pedidos entregues + vendas avulsas lançadas no
-- financeiro (categoria do grupo "venda"). Cancelados NUNCA entram.
-- A API sempre filtra por confeitaria_id ao consultar esta visão.
-- =====================================================================
CREATE OR REPLACE VIEW vendas_realizadas AS
  SELECT p.confeitaria_id, p.id AS pedido_id, NULL AS entrada_id, p.data, p.horario, p.canal, p.cliente_id, p.campanha_id,
         (p.subtotal + p.taxa_entrega) AS bruto, p.desconto, p.total AS liquido, p.taxa_entrega,
         p.custo_produtos AS custo, p.valor_taxas AS taxas, 1 AS custo_conhecido
    FROM pedidos p WHERE p.status = 'entregue'
  UNION ALL
  SELECT e.confeitaria_id, NULL, e.id, e.data, NULL, COALESCE(e.canal,'outros'), NULL, NULL,
         e.valor, 0, e.valor, 0, 0, 0, 0
    FROM entradas e JOIN categorias c ON c.confeitaria_id = e.confeitaria_id AND c.tipo = 'receita' AND c.nome = e.categoria AND c.grupo = 'venda'
   WHERE e.status <> 'cancelado' AND e.automatica = 0;
