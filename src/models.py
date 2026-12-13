from datetime import datetime, date
from decimal import Decimal, InvalidOperation
from typing import List, Dict, Any


class ErroValidacaoPlanilha(Exception):
    """Exceção lançada quando algum dado da planilha é inválido."""
    pass


class Lancamento:
    """Classe base que representa um lançamento financeiro e valida seus próprios dados."""

    FORMATOS_DATA = ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y")

    def __init__(
        self,
        negocio_id: int,
        data_raw: Any,
        categoria: str,
        tipo: str,
        valor_raw: Any,
        descricao: str = "",
    ):
        self.negocio_id = negocio_id
        self.data_raw = data_raw
        self.categoria = (categoria or "Geral").strip()
        self.tipo = (tipo or "").strip().upper()
        self.valor_raw = valor_raw
        self.descricao = (descricao or "").strip()

        self.data_lancamento: date | None = None
        self.valor: Decimal | None = None

    def _normalizar_data(self) -> date:
        if isinstance(self.data_raw, date):
            return self.data_raw
        if not isinstance(self.data_raw, str) or not self.data_raw.strip():
            raise ErroValidacaoPlanilha("Data ausente ou vazia no lançamento.")

        texto = self.data_raw.strip()
        for fmt in self.FORMATOS_DATA:
            try:
                return datetime.strptime(texto, fmt).date()
            except ValueError:
                continue
        raise ErroValidacaoPlanilha(f"Formato de data inválido: '{self.data_raw}'.")

    def _normalizar_valor(self) -> Decimal:
        if self.valor_raw is None or str(self.valor_raw).strip() == "":
            raise ErroValidacaoPlanilha("Valor ausente no lançamento.")

        texto = str(self.valor_raw).strip().replace("R$", "").replace(" ", "")
        # Trata formato brasileiro (ex: 1.250,50 -> 1250.50)
        if "," in texto and "." in texto:
            texto = texto.replace(".", "").replace(",", ".")
        elif "," in texto:
            texto = texto.replace(",", ".")

        try:
            valor = Decimal(texto).quantize(Decimal("0.01"))
        except InvalidOperation:
            raise ErroValidacaoPlanilha(f"Valor numérico inválido: '{self.valor_raw}'.")

        if valor <= Decimal("0.00"):
            raise ErroValidacaoPlanilha(f"O valor deve ser maior que zero: {valor}.")
        return valor

    def validar(self) -> None:
        if not isinstance(self.negocio_id, int) or self.negocio_id <= 0:
            raise ErroValidacaoPlanilha(f"ID de negócio inválido: {self.negocio_id}.")
        if self.tipo not in ("RECEITA", "DESPESA", "IMPOSTO"):
            raise ErroValidacaoPlanilha(f"Tipo de lançamento inválido: '{self.tipo}'.")
        if not self.categoria:
            raise ErroValidacaoPlanilha("Categoria não pode ficar vazia.")

        self.data_lancamento = self._normalizar_data()
        self.valor = self._normalizar_valor()

    def to_dict(self) -> Dict[str, Any]:
        return {
            "negocio_id": self.negocio_id,
            "data_lancamento": self.data_lancamento.isoformat() if self.data_lancamento else None,
            "categoria": self.categoria,
            "tipo": self.tipo,
            "valor": float(self.valor) if self.valor is not None else 0.0,
            "descricao": self.descricao,
        }


class LancamentoImposto(Lancamento):
    """Subclasse especializada que aplica polimorfismo na validação de tributos."""

    def __init__(
        self,
        negocio_id: int,
        data_raw: Any,
        categoria: str,
        valor_raw: Any,
        aliquota_percentual: float = 0.0,
        descricao: str = "",
    ):
        super().__init__(negocio_id, data_raw, categoria, "IMPOSTO", valor_raw, descricao)
        self.aliquota_percentual = aliquota_percentual

    def validar(self) -> None:
        super().validar()
        if self.aliquota_percentual < 0 or self.aliquota_percentual > 100:
            raise ErroValidacaoPlanilha(
                f"Alíquota de imposto fora da faixa permitida: {self.aliquota_percentual}%."
            )


class Planilha:
    """Gerencia a coleção de lançamentos, valida colunas obrigatórias e consolida métricas."""

    COLUNAS_OBRIGATORIAS = {"negocio_id", "data", "categoria", "tipo", "valor"}

    def __init__(self, nome_arquivo: str, linhas: List[Dict[str, Any]]):
        self.nome_arquivo = nome_arquivo
        self.linhas_brutas = linhas
        self.lancamentos: List[Lancamento] = []
        self.indice_por_negocio: Dict[int, List[Lancamento]] = {}

    def validar_colunas(self) -> None:
        if not self.linhas_brutas:
            raise ErroValidacaoPlanilha("A planilha enviada está vazia.")
        colunas_encontradas = set(self.linhas_brutas[0].keys())
        faltantes = self.COLUNAS_OBRIGATORIAS - colunas_encontradas
        if faltantes:
            raise ErroValidacaoPlanilha(
                f"Colunas obrigatórias ausentes: {', '.join(sorted(faltantes))}."
            )

    def processar_e_validar(self) -> List[Lancamento]:
        self.validar_colunas()
        self.lancamentos.clear()
        self.indice_por_negocio.clear()

        for idx, linha in enumerate(self.linhas_brutas, start=1):
            try:
                tipo = str(linha.get("tipo", "")).strip().upper()
                negocio_id = int(linha.get("negocio_id"))

                if tipo == "IMPOSTO":
                    item: Lancamento = LancamentoImposto(
                        negocio_id=negocio_id,
                        data_raw=linha.get("data"),
                        categoria=linha.get("categoria", "Tributos"),
                        valor_raw=linha.get("valor"),
                        aliquota_percentual=float(linha.get("aliquota", 0.0)),
                        descricao=linha.get("descricao", ""),
                    )
                else:
                    item = Lancamento(
                        negocio_id=negocio_id,
                        data_raw=linha.get("data"),
                        categoria=linha.get("categoria", "Geral"),
                        tipo=tipo,
                        valor_raw=linha.get("valor"),
                        descricao=linha.get("descricao", ""),
                    )

                # Polimorfismo: cada classe executa sua própria regra de validação
                item.validar()
                self.lancamentos.append(item)
                self.indice_por_negocio.setdefault(negocio_id, []).append(item)

            except (ValueError, TypeError, ErroValidacaoPlanilha) as erro:
                raise ErroValidacaoPlanilha(f"Erro na linha {idx}: {erro}") from erro

        return self.lancamentos

    def buscar_por_negocio(self, negocio_id: int) -> List[Lancamento]:
        """Busca direta O(1) pelo dicionário indexado."""
        return self.indice_por_negocio.get(negocio_id, [])

    def consolidar_metricas(self, receita_periodo_anterior: float | None = None) -> Dict[str, Any]:
        """Calcula todos os números de forma determinística (sem delegar conta para IA)."""
        total_receitas = Decimal("0.00")
        total_despesas = Decimal("0.00")
        total_impostos = Decimal("0.00")
        contagem_por_tipo: Dict[str, int] = {}
        soma_por_categoria: Dict[str, Decimal] = {}

        for item in self.lancamentos:
            assert item.valor is not None
            contagem_por_tipo[item.tipo] = contagem_por_tipo.get(item.tipo, 0) + 1
            soma_por_categoria[item.categoria] = (
                soma_por_categoria.get(item.categoria, Decimal("0.00")) + item.valor
            )

            if item.tipo == "RECEITA":
                total_receitas += item.valor
            elif item.tipo == "DESPESA":
                total_despesas += item.valor
            elif item.tipo == "IMPOSTO":
                total_impostos += item.valor

        lucro_liquido = total_receitas - total_despesas - total_impostos

        crescimento_percentual = None
        if receita_periodo_anterior and receita_periodo_anterior > 0:
            anterior = Decimal(str(receita_periodo_anterior))
            crescimento_percentual = round(
                float(((total_receitas - anterior) / anterior) * Decimal("100")), 2
            )

        return {
            "total_registros": len(self.lancamentos),
            "total_receitas": float(total_receitas),
            "total_despesas": float(total_despesas),
            "total_impostos": float(total_impostos),
            "lucro_liquido": float(lucro_liquido),
            "crescimento_receita_pct": crescimento_percentual,
            "contagem_por_tipo": contagem_por_tipo,
            "soma_por_categoria": {k: float(v) for k, v in soma_por_categoria.items()},
        }