const lancamentosExemplo = [
  { data: "10/11/2026", categoria: "Consultas", tipo: "RECEITA", valor: 4500.0 },
  { data: "12/11/2026", categoria: "Insumos", tipo: "DESPESA", valor: 1200.5 },
  { data: "15/11/2026", categoria: "Simples Nacional", tipo: "IMPOSTO", valor: 450.0 }
];

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function renderTabela() {
  const tbody = document.getElementById("tabela-lancamentos");
  tbody.innerHTML = lancamentosExemplo
    .map(
      (item) => `
      <tr>
        <td>${item.data}</td>
        <td>${item.categoria}</td>
        <td>${item.tipo}</td>
        <td>${formatarMoeda(item.valor)}</td>
      </tr>
    `
    )
    .join("");
}

function calcularTotais(lancamentos) {
  const receitas = lancamentos
    .filter((item) => item.tipo === "RECEITA")
    .reduce((acc, item) => acc + item.valor, 0);

  const despesas = lancamentos
    .filter((item) => item.tipo === "DESPESA")
    .reduce((acc, item) => acc + item.valor, 0);

  const impostos = lancamentos
    .filter((item) => item.tipo === "IMPOSTO")
    .reduce((acc, item) => acc + item.valor, 0);

  const lucroLiquido = receitas - despesas - impostos;

  return { receitas, despesas, impostos, lucroLiquido };
}

function processar(simularDivergenciaIA) {
  const { receitas, despesas, impostos, lucroLiquido } = calcularTotais(lancamentosExemplo);

  document.getElementById("kpi-receitas").textContent = formatarMoeda(receitas);
  document.getElementById("kpi-despesas").textContent = formatarMoeda(despesas);
  document.getElementById("kpi-impostos").textContent = formatarMoeda(impostos);
  document.getElementById("kpi-lucro").textContent = formatarMoeda(lucroLiquido);

  const badge = document.getElementById("origem-badge");
  const resumoEl = document.getElementById("texto-resumo");

  if (simularDivergenciaIA) {
    badge.textContent = "FALLBACK_DETERMINISTICO";
    badge.className = "badge fallback";
    resumoEl.textContent =
      "Divergência numérica detectada na resposta da IA. Exibindo resumo oficial consolidado: " +
      `receitas de ${formatarMoeda(receitas)}, despesas de ${formatarMoeda(despesas)}, ` +
      `impostos de ${formatarMoeda(impostos)} e resultado líquido de ${formatarMoeda(lucroLiquido)}.`;
  } else {
    badge.textContent = "RESUMO_CONSOLIDADO";
    badge.className = "badge";
    resumoEl.textContent =
      `No período analisado, o negócio somou ${formatarMoeda(receitas)} em receitas, ` +
      `${formatarMoeda(despesas)} em despesas e ${formatarMoeda(impostos)} em impostos, ` +
      `fechando com resultado líquido de ${formatarMoeda(lucroLiquido)}.`;
  }
}

document.getElementById("btn-padrao").addEventListener("click", () => processar(false));
document.getElementById("btn-fallback").addEventListener("click", () => processar(true));

renderTabela();