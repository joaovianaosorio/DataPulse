import json
from typing import List, Dict, Any, Optional
import mysql.connector
from mysql.connector import Error

from src.models import Lancamento, ErroValidacaoPlanilha


class RepositorioDataPulse:
    """Camada de acesso a dados no MySQL com controle transacional."""

    def __init__(self, host: str, user: str, password: str, database: str, port: int = 3306):
        self.config = {
            "host": host,
            "user": user,
            "password": password,
            "database": database,
            "port": port,
        }

    def conectar(self):
        return mysql.connector.connect(**self.config)

    def salvar_lote_lancamentos(
        self,
        negocio_id: int,
        nome_arquivo: str,
        lancamentos: List[Lancamento],
    ) -> int:
        """Persiste lote e lançamentos de forma atômica (tudo ou nada)."""
        if not lancamentos:
            raise ErroValidacaoPlanilha("Nenhum lançamento válido para salvar.")

        conn = None
        cursor = None
        try:
            conn = self.conectar()
            conn.start_transaction()
            cursor = conn.cursor()

            # Garante que o negócio existe (evita erro de chave estrangeira antes de inserir lote)
            cursor.execute("SELECT id FROM negocios WHERE id = %s", (negocio_id,))
            if cursor.fetchone() is None:
                raise ErroValidacaoPlanilha(f"Negócio com ID {negocio_id} não encontrado.")

            cursor.execute(
                """
                INSERT INTO lotes_importacao (negocio_id, nome_arquivo, total_registros, status)
                VALUES (%s, %s, %s, 'PROCESSADO')
                """,
                (negocio_id, nome_arquivo, len(lancamentos)),
            )
            lote_id = cursor.lastrowid

            sql_lancamento = """
                INSERT INTO lancamentos
                    (negocio_id, lote_id, data_lancamento, categoria, tipo, valor, descricao)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """
            valores = [
                (
                    item.negocio_id,
                    lote_id,
                    item.data_lancamento,
                    item.categoria,
                    item.tipo,
                    item.valor,
                    item.descricao,
                )
                for item in lancamentos
            ]
            cursor.executemany(sql_lancamento, valores)

            conn.commit()
            return int(lote_id)

        except Exception as erro:
            if conn:
                try:
                    conn.rollback()
                    # Registra tentativa de lote falho fora da transação abortada, se possível
                    cursor_falha = conn.cursor()
                    cursor_falha.execute(
                        """
                        INSERT INTO lotes_importacao (negocio_id, nome_arquivo, total_registros, status)
                        VALUES (%s, %s, %s, 'FALHA')
                        """,
                        (negocio_id, nome_arquivo, len(lancamentos)),
                    )
                    conn.commit()
                    cursor_falha.close()
                except Error:
                    pass
            raise erro
        finally:
            if cursor:
                cursor.close()
            if conn and conn.is_connected():
                conn.close()

    def buscar_totais_por_periodo(
        self,
        negocio_id: int,
        data_inicio: str,
        data_fim: str,
    ) -> Dict[str, Any]:
        """Consulta otimizada pelo índice composto (negocio_id, data_lancamento)."""
        conn = None
        cursor = None
        try:
            conn = self.conectar()
            cursor = conn.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT
                    tipo,
                    COUNT(*) AS quantidade,
                    COALESCE(SUM(valor), 0) AS total
                FROM lancamentos
                WHERE negocio_id = %s
                  AND data_lancamento BETWEEN %s AND %s
                GROUP BY tipo
                """,
                (negocio_id, data_inicio, data_fim),
            )
            linhas = cursor.fetchall()
            return {"negocio_id": negocio_id, "periodo": [data_inicio, data_fim], "totais": linhas}
        finally:
            if cursor:
                cursor.close()
            if conn and conn.is_connected():
                conn.close()

    def salvar_resumo(
        self,
        negocio_id: int,
        lote_id: int,
        origem: str,
        texto_resumo: str,
        payload_metricas: Dict[str, Any],
    ) -> None:
        conn = None
        cursor = None
        try:
            conn = self.conectar()
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO resumos_ia (negocio_id, lote_id, origem, texto_resumo, payload_metricas)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (negocio_id, lote_id, origem, texto_resumo, json.dumps(payload_metricas, ensure_ascii=False)),
            )
            conn.commit()
        finally:
            if cursor:
                cursor.close()
            if conn and conn.is_connected():
                conn.close()