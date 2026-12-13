CREATE DATABASE IF NOT EXISTS datapulse
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE datapulse;

-- 1. Tabela de Negócios (Entidade pai)
CREATE TABLE IF NOT EXISTS negocios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    segmento VARCHAR(80),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabela de Lotes de Importação (Controle de uploads)
CREATE TABLE IF NOT EXISTS lotes_importacao (
    id INT AUTO_INCREMENT PRIMARY KEY,
    negocio_id INT NOT NULL,
    nome_arquivo VARCHAR(180) NOT NULL,
    total_registros INT NOT NULL DEFAULT 0,
    status ENUM('PROCESSADO', 'FALHA') NOT NULL DEFAULT 'PROCESSADO',
    importado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lote_negocio
        FOREIGN KEY (negocio_id) REFERENCES negocios(id)
        ON DELETE RESTRICT
);

-- 3. Tabela de Lançamentos Normalizados
CREATE TABLE IF NOT EXISTS lancamentos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    negocio_id INT NOT NULL,
    lote_id INT NOT NULL,
    data_lancamento DATE NOT NULL,
    categoria VARCHAR(80) NOT NULL,
    tipo ENUM('RECEITA', 'DESPESA', 'IMPOSTO') NOT NULL,
    valor DECIMAL(12, 2) NOT NULL,
    descricao VARCHAR(255),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lancamento_negocio
        FOREIGN KEY (negocio_id) REFERENCES negocios(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_lancamento_lote
        FOREIGN KEY (lote_id) REFERENCES lotes_importacao(id)
        ON DELETE CASCADE
);

-- Índice composto focado nas consultas de filtro por negócio e período do dashboard
CREATE INDEX idx_lancamentos_negocio_data
    ON lancamentos (negocio_id, data_lancamento);

-- 4. Tabela de Resumos Gerados (IA ou Fallback)
CREATE TABLE IF NOT EXISTS resumos_ia (
    id INT AUTO_INCREMENT PRIMARY KEY,
    negocio_id INT NOT NULL,
    lote_id INT NOT NULL,
    origem ENUM('LLM', 'FALLBACK_DETERMINISTICO') NOT NULL,
    texto_resumo TEXT NOT NULL,
    payload_metricas JSON NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_resumo_negocio
        FOREIGN KEY (negocio_id) REFERENCES negocios(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_resumo_lote
        FOREIGN KEY (lote_id) REFERENCES lotes_importacao(id)
        ON DELETE CASCADE
);

-- Dados iniciais de exemplo para teste imediato
INSERT INTO negocios (id, nome, segmento)
VALUES (1, 'Clínica Vida & Saúde', 'Saúde')
ON DUPLICATE KEY UPDATE nome = VALUES(nome);