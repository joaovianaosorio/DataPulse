# DataPulse

Projeto de extensão em Análise e Desenvolvimento de Sistemas (IFSP) voltado à consolidação de lançamentos financeiros de pequenos negócios em indicadores claros, auditáveis e seguros.

## Principais funcionalidades
- **Cálculo determinístico:** consolida `RECEITA`, `DESPESA` e `IMPOSTO` e calcula o `resultado_liquido` de forma previsível.
- **Resumo seguro com fallback determinístico:** valida os valores apresentados no resumo e, em caso de divergência numérica da IA, bloqueia o texto incorreto e exibe o resumo oficial consolidado.
- **Gestão de negócios e importação `.csv`:** permite alternar ou criar negócios, importar lançamentos via arquivo `.csv` com validação e prevenção de duplicidades, filtrar por tipo, inspecionar o payload JSON e baixar o relatório consolidado em `.txt`.

## Estrutura do projeto
- `database/schema.sql`: estrutura relacional e índices.
- `src/`: modelos, repositório, serviço de IA/validação e fluxo principal em Python.
- `php/resumo_api.php`: endpoint REST em PHP para consumo via JSON.
- `tests/test_scenarios.py`: cenários de validação e fallback.
- `web/`: interface web (`index.html`, `styles.css` e `script.js`).