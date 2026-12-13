from src.models import Planilha, ErroValidacaoPlanilha
from src.ai_service import ServicoResumoIA


def testar_validacao_e_metricas():
    linhas = [
        {"negocio_id": 1, "data": "01/12/2026", "categoria": "Vendas", "tipo": "RECEITA", "valor": "1.130,00"},
        {"negocio_id": 1, "data": "02/12/2026", "categoria": "Impostos", "tipo": "IMPOSTO", "valor": "130,00", "aliquota": 11.5},
    ]
    planilha = Planilha("teste.csv", linhas)
    planilha.processar_e_validar()
    metricas = planilha.consolidar_metricas(receita_periodo_anterior=1000.00)

    assert metricas["total_receitas"] == 1130.0
    assert metricas["total_impostos"] == 130.0
    assert metricas["lucro_liquido"] == 1000.0
    assert metricas["crescimento_receita_pct"] == 13.0
    assert len(planilha.buscar_por_negocio(1)) == 2


def testar_coluna_faltando():
    linhas_sem_valor = [{"negocio_id": 1, "data": "01/12/2026", "categoria": "Vendas", "tipo": "RECEITA"}]
    planilha = Planilha("invalida.csv", linhas_sem_valor)
    try:
        planilha.processar_e_validar()
        assert False, "Deveria ter falhado por coluna ausente."
    except ErroValidacaoPlanilha:
        assert True


def testar_fallback_quando_ia_alucina_percentual():
    metricas = {
        "total_receitas": 1130.0,
        "total_despesas": 0.0,
        "total_impostos": 130.0,
        "lucro_liquido": 1000.0,
        "crescimento_receita_pct": 13.0,
    }
    servico = ServicoResumoIA(api_url="https://api.exemplo.com/v1/chat/completions", api_key="chave-teste")
    # Simula resposta com percentual divergente (30% vs 13% real)
    servico._chamar_api_llm = lambda _: "A receita cresceu 30% no período."  # type: ignore

    resultado = servico.gerar_resumo_seguro(metricas)
    assert resultado["origem"] == "FALLBACK_DETERMINISTICO"
    assert "13.0%" in resultado["texto"]


if __name__ == "__main__":
    testar_validacao_e_metricas()
    testar_coluna_faltando()
    testar_fallback_quando_ia_alucina_percentual()
    print("Todos os cenários de teste passaram!")