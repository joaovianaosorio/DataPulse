# DataPulse

Projeto de extensão em Análise e Desenvolvimento de Sistemas (IFSP) voltado à transformação de planilhas de pequenos negócios em indicadores financeiros confiáveis e resumos com apoio de IA e fallback determinístico.

## Arquitetura e Decisões Técnicas
- **Modelagem POO e Polimorfismo (`src/models.py`)**: classes `Lancamento`, `LancamentoImposto` e `Planilha` com normalização de datas e valores, validação de colunas obrigatórias, indexação por negócio e cálculo determinístico de métricas (evitando cálculos via LLM).
- **Persistência Transacional (`src/repository.py` e `database/schema.sql`)**: tabelas normalizadas (`negocios`, `lotes_importacao`, `lancamentos`, `resumos_ia`), chaves estrangeiras, índice composto `(negocio_id, data_lancamento)` e controle transacional (`commit`/`rollback`).
- **Serviço de IA com Guardrails (`src/ai_service.py`)**: integração REST com *timeout*, *retry*, validação de consistência numérica, log de divergências e *fallback* determinístico com transparência ao usuário.
- **Orquestração e Testes (`src/app.py` e `tests/test_scenarios.py`)**: fluxo ponta a ponta e cenários de validação, erro de schema e prevenção de divergência numérica.