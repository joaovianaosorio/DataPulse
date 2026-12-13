import json
import logging
import re
import time
from typing import Dict, Any, Tuple
import requests

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("datapulse.ai")


class ServicoResumoIA:
    """Gera resumos executivos a partir de métricas já calculadas, com validação e fallback."""

    def __init__(
        self,
        api_url: str = "",
        api_key: str = "",
        modelo: str = "gpt-4o-mini",
        timeout_seg: float = 10.0,
        max_retries: int = 2,
    ):
        self.api_url = api_url.strip()
        self.api_key = api_key.strip()
        self.modelo = modelo
        self.timeout_seg = timeout_seg
        self.max_retries = max_retries

    def gerar_fallback_deterministico(self, metricas: Dict[str, Any], motivo: str) -> str:
        """Resumo seguro e transparente baseado exclusivamente nos números oficiais."""
        receitas = metricas.get("total_receitas", 0.0)
        despesas = metricas.get("total_despesas", 0.0)
        impostos = metricas.get("total_impostos", 0.0)
        lucro = metricas.get("lucro_liquido", 0.0)
        crescimento = metricas.get("crescimento_receita_pct")

        linha_crescimento = (
            f"Variação de receita vs. período anterior: {crescimento}%."
            if crescimento is not None
            else "Variação vs. período anterior: não informada."
        )

        return (
            "Exibindo o resumo direto dos seus indicadores consolidados para garantir a "
            f"precisão dos números ({motivo}). "
            f"Receitas: R$ {receitas:.2f} | Despesas: R$ {despesas:.2f} | "
            f"Impostos: R$ {impostos:.2f} | Resultado líquido: R$ {lucro:.2f}. "
            f"{linha_crescimento}"
        )

    def _chamar_api_llm(self, metricas: Dict[str, Any]) -> str:
        """Chamada REST com retry simples e instrução estrita para não calcular nem inventar."""
        if not self.api_url or not self.api_key:
            raise RuntimeError("API de LLM não configurada no ambiente.")

        prompt_sistema = (
            "Você é um assistente de leitura de indicadores para pequenos negócios. "
            "NUNCA calcule, estime ou altere números. Use APENAS os valores fornecidos no JSON. "
            "Responda em JSON no formato: {\"resumo\": \"...\"}."
        )
        prompt_usuario = (
            "Gere um resumo curto e claro para o dono do negócio com base nestas métricas já calculadas:\n"
            f"{json.dumps(metricas, ensure_ascii=False)}"
        )

        payload = {
            "model": self.modelo,
            "messages": [
                {"role": "system", "content": prompt_sistema},
                {"role": "user", "content": prompt_usuario},
            ],
            "temperature": 0.1,
        }
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        ultimo_erro: Exception | None = None
        for tentativa in range(1, self.max_retries + 2):
            try:
                resp = requests.post(
                    self.api_url,
                    json=payload,
                    headers=headers,
                    timeout=self.timeout_seg,
                )
                resp.raise_for_status()
                dados = resp.json()
                conteudo = dados["choices"][0]["message"]["content"]

                # Tenta extrair o campo "resumo" caso venha em JSON
                try:
                    parsed = json.loads(conteudo)
                    if isinstance(parsed, dict) and isinstance(parsed.get("resumo"), str):
                        return parsed["resumo"].strip()
                except json.JSONDecodeError:
                    pass

                return str(conteudo).strip()
            except Exception as exc:
                ultimo_erro = exc
                logger.warning("Falha na tentativa %s da API de IA: %s", tentativa, exc)
                if tentativa <= self.max_retries:
                    time.sleep(0.5 * tentativa)

        raise RuntimeError(f"Falha após retries na API de IA: {ultimo_erro}")

    def _validar_fidelidade_percentual(self, texto: str, metricas: Dict[str, Any]) -> Tuple[bool, str]:
        """Verifica se percentuais mencionados no texto divergem do crescimento oficial."""
        crescimento_real = metricas.get("crescimento_receita_pct")
        if crescimento_real is None:
            return True, "ok"

        # Busca padrões como "30%" ou "30,5%"
        encontrados = re.findall(r"(-?\d+(?:[.,]\d+)?)\s*%", texto)
        for bruto in encontrados:
            valor_citado = float(bruto.replace(",", "."))
            # Tolerância de 0.5 ponto percentual para arredondamento
            if abs(valor_citado - float(crescimento_real)) > 0.5:
                return (
                    False,
                    f"Divergência de percentual: IA citou {valor_citado}% mas o cálculo real é {crescimento_real}%",
                )
        return True, "ok"

    def gerar_resumo_seguro(self, metricas: Dict[str, Any]) -> Dict[str, Any]:
        """Orquestra geração, validação e fallback com registro de log interno."""
        try:
            texto_ia = self._chamar_api_llm(metricas)
            valido, detalhe = self._validar_fidelidade_percentual(texto_ia, metricas)

            if not valido:
                logger.error(
                    "Alerta de divergência na saída da IA | detalhe=%s | metricas=%s | resposta_ia=%s",
                    detalhe,
                    json.dumps(metricas, ensure_ascii=False),
                    texto_ia,
                )
                # Segunda tentativa rápida com reforço explícito antes do fallback definitivo
                texto_fallback = self.gerar_fallback_deterministico(
                    metricas, motivo="validação de consistência numérica"
                )
                return {"origem": "FALLBACK_DETERMINISTICO", "texto": texto_fallback, "alerta": detalhe}

            return {"origem": "LLM", "texto": texto_ia, "alerta": None}

        except Exception as exc:
            logger.error(
                "Fallback acionado por erro na integração de IA | erro=%s | metricas=%s",
                exc,
                json.dumps(metricas, ensure_ascii=False),
            )
            texto_fallback = self.gerar_fallback_deterministico(
                metricas, motivo="indisponibilidade temporária do serviço de resumo"
            )
            return {"origem": "FALLBACK_DETERMINISTICO", "texto": texto_fallback, "alerta": str(exc)}