const lancamentos = [
  { data: "10/11/2026", categoria: "Consultas", tipo: "RECEITA", valor: 4500.0 },
  { data: "12/11/2026", categoria: "Insumos", tipo: "DESPESA", valor: 1200.5 },
  { data: "15/11/2026", categoria: "Simples Nacional", tipo: "IMPOSTO", valor: 450.0 }
];

let filtroAtual = "TODOS";
let ultimoModoFallback = false;

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function calcularTotais(lista) {
  const receitas = lista
    .filter((item) => item.tipo === "RECEITA")
    .reduce((acc, item) => acc + item.valor, 0);

  const despesas = lista
    .filter((item) => item.tipo === "DESPESA")
    .reduce((acc, item) => acc + item.valor, 0);

  const impostos = lista
    .filter((item) => item.tipo === "IMPOSTO")
    .reduce((acc, item) => acc + item.valor, 0);

  const lucroLiquido = receitas - despesas - impostos;

  return {
    receitas: Number(receitas.toFixed(2)),
    despesas: Number(despesas.toFixed(2)),
    impostos: Number(impostos.toFixed(2)),
    lucroLiquido: Number(lucroLiquido.toFixed(2))
  };
}

function atualizarCards(totais) {
  document.getElementById("kpi-receitas").textContent = formatarMoeda(totais.receitas);
  document.getElementById("kpi-despesas").textContent = formatarMoeda(totais.despesas);
  document.getElementById("kpi-impostos").textContent = formatarMoeda(totais.impostos);
  document.getElementById("kpi-lucro").textContent = formatarMoeda(totais.lucroLiquido);
}

function atualizarJsonPreview(totais, modoFallback) {
  const previewEl = document.getElementById("json-preview");
  if (!previewEl) return;

  const payload = {
    negocio_nome: "Clínica Vida & Saúde",
    periodo: "2026-11",
    modo_resumo: modoFallback ? "FALLBACK_DETERMINISTICO" : "RESUMO_VALIDADO",
    total_receitas: totais.receitas,
    total_despesas: totais.despesas,
    total_impostos: totais.impostos,
    lucro_liquido: totais.lucroLiquido,
    total_lancamentos: lancamentos.length
  };

  previewEl.textContent = JSON.stringify(payload, null, 2);
}

function renderTabela() {
  const tbody = document.getElementById("tabela-lancamentos");
  const filtrados =
    filtroAtual === "TODOS"
      ? lancamentos
      : lancamentos.filter((item) => item.tipo === filtroAtual);

  document.getElementById("contador-linhas").textContent =
    `${filtrados.length} de ${lancamentos.length} registro(s) exibido(s)`;

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align:center; color:#94a3b8; padding:20px;">
          Nenhum lançamento encontrado para o filtro selecionado.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtrados
    .map(
      (item) => `
      <tr>
        <td>${item.data}</td>
        <td>${item.categoria}</td>
        <td><span class="tipo-pill tipo-${item.tipo}">${item.tipo}</span></td>
        <td class="col-valor">${formatarMoeda(item.valor)}</td>
      </tr>
    `
    )
    .join("");
}

function processar(simularDivergenciaIA) {
  ultimoModoFallback = simularDivergenciaIA;
  const totais = calcularTotais(lancamentos);
  atualizarCards(totais);
  atualizarJsonPreview(totais, simularDivergenciaIA);

  const box = document.getElementById("box-resumo");
  const badge = document.getElementById("origem-badge");
  const meta = document.getElementById("meta-validacao");
  const resumoEl = document.getElementById("texto-resumo");

  if (simularDivergenciaIA) {
    box.classList.add("modo-fallback");
    badge.textContent = "FALLBACK_DETERMINISTICO";
    badge.className = "badge fallback";
    meta.textContent = "Divergência detectada • Resposta da IA bloqueada • Fallback ativo";
    resumoEl.textContent =
      "A resposta da IA apresentou divergência numérica em relação aos indicadores calculados e foi bloqueada antes de ir para a tela. " +
      `Exibindo resumo oficial consolidado: receitas de ${formatarMoeda(totais.receitas)}, ` +
      `despesas de ${formatarMoeda(totais.despesas)}, impostos de ${formatarMoeda(totais.impostos)} ` +
      `e resultado líquido de ${formatarMoeda(totais.lucroLiquido)}.`;
  } else {
    box.classList.remove("modo-fallback");
    badge.textContent = "RESUMO_VALIDADO";
    badge.className = "badge";
    meta.textContent = "Cálculo determinístico conferido • Pronto para consumo";
    resumoEl.textContent =
      `No período analisado, a Clínica Vida & Saúde somou ${formatarMoeda(totais.receitas)} em receitas, ` +
      `${formatarMoeda(totais.despesas)} em despesas e ${formatarMoeda(totais.impostos)} em impostos, ` +
      `fechando com resultado líquido de ${formatarMoeda(totais.lucroLiquido)}.`;
  }
}

function trocarAba(nomeAba) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("ativo", btn.dataset.aba === nomeAba);
  });

  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("ativa", sec.id === `aba-${nomeAba}`);
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => trocarAba(btn.dataset.aba));
});

document.getElementById("ir-para-simulador").addEventListener("click", () => {
  trocarAba("dashboard");
});

document.getElementById("btn-padrao").addEventListener("click", () => processar(false));
document.getElementById("btn-fallback").addEventListener("click", () => processar(true));

document.querySelectorAll(".filtro-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filtro-btn").forEach((b) => b.classList.remove("ativo"));
    btn.classList.add("ativo");
    filtroAtual = btn.dataset.filtro;
    renderTabela();
  });
});

document.getElementById("form-lancamento").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = document.getElementById("campo-data").value.trim();
  const categoria = document.getElementById("campo-categoria").value.trim();
  const tipo = document.getElementById("campo-tipo").value;
  const valor = parseFloat(document.getElementById("campo-valor").value);

  if (!data || !categoria || Number.isNaN(valor) || valor <= 0) {
    return;
  }

  lancamentos.push({ data, categoria, tipo, valor });
  renderTabela();
  processar(ultimoModoFallback);
  event.target.reset();
});

renderTabela();
processar(false);