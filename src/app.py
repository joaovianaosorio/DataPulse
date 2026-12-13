import os
from typing import List, Dict, Any, Optional

from src.models import Planilha, ErroValidacaoPlanilha
from src.repository import RepositorioDataPulse
from src.ai_service import ServicoResumoIA


def construir_repositorio_do_ambiente() -> Optional[RepositorioDataPulse]:
    """Cria o repositório se as variáveis do MySQL estiverem configuradas."""
    host = os.getenv("MYSQL_HOST", "").strip()
    user = os.getenv("MYSQL_USER", "").strip()
    database = os.getenv("MYSQL_DATABASE", "datapulse").strip()
    if not host or not user:
        return None

    password = os.getenv("MYSQL_PASSWORD", "")
    port = int(os.getenv("MYSQL_PORT", "3306"))
    return RepositorioDataPulse(host=host, user=user, password=password, database=database, port=port)


def construir_servico_ia_do_ambiente() -> ServicoResumoIA:
    return ServicoResumoIA(
        api_url=os.getenv("LLM_API_URL", ""),
        api_key=os.getenv("LLM_API_KEY", ""),
        modelo=os.getenv("LLM_MODEL", "gpt-4o-mini"),
    )


def processar_planilha_datapulse(
    negocio_id: int,
    nome_arquivo: str,
    linhas: List[Dict[str, Any]],
    receita_periodo_anterior: Optional[float] = None,
    persistir_no_banco: bool = False,
) -> Dict[str, Any]:
    """Executa o pipeline completo: validação -> métricas -> resumo IA/fallback -> persistência opcional."""
    planilha = Planilha(nome_arquivo=nome_arquivo, linhas=linhas)
    lancamentos_validos = planilha.processar_e_validar()
    metricas = planilha.consolidar_metricas(receita_periodo_anterior=receita_periodo_anterior)

    servico_ia = construir_servico_ia_do_ambiente()
    resumo = servico_ia.gerar_resumo_seguro(metricas)

    lote_id_salvo: Optional[int] = None
    if persistir_no_banco:
        repo = construir_repositorio_do_ambiente()
        if repo is None:
            raise RuntimeError("Variáveis MYSQL_HOST / MYSQL_USER não definidas para persistência.")
        lote_id_salvo = repo.salvar_lote_lancamentos(
            negocio_id=negocio_id,
            nome_arquivo=nome_arquivo,
            lancamentos=lancamentos_validos,
        )
        repo.salvar_resumo(
            negocio_id=negocio_id,
            lote_id=lote_id_salvo,
            origem=resumo["origem"],
            texto_resumo=resumo["texto"],
            payload_metricas=metricas,
        )

    return {
        "negocio_id": negocio_id,
        "arquivo": nome_arquivo,
        "lote_id": lote_id_salvo,
        "metricas": metricas,
        "resumo": resumo,
        "registros_processados": [item.to_dict() for item in lancamentos_validos],
    }


if __name__ == "__main__":
    exemplo_linhas = [
        {
            "negocio_id": 1,
            "data": "10/11/2026",
            "categoria": "Consultas",
            "tipo": "RECEITA",
            "valor": "R$ 4.500,00",
            "descricao": "Atendimento mensal",
        },
        {
            "negocio_id": 1,
            "data": "12/11/2026",
            "categoria": "Insumos",
            "tipo": "DESPESA",
            "valor": "1.200,50",
            "descricao": "Materiais",
        },
        {
            "negocio_id": 1,
            "data": "15/11/2026",
            "categoria": "Simples Nacional",
            "tipo": "IMPOSTO",
            "valor": "450,00",
            "aliquota": 10.0,
            "descricao": "Tributo do mês",
        },
    ]

    try:
        resultado = processar_planilha_datapulse(
            negocio_id=1,
            nome_arquivo="movimentacao_novembro.csv",
            linhas=exemplo_linhas,
            receita_periodo_anterior=4000.00,
            persistir_no_banco=False,
        )
        print("Métricas consolidadas:", resultado["metricas"])
        print("Resumo gerado:", resultado["resumo"])
    except ErroValidacaoPlanilha as err:
        print("Erro de validação:", err)