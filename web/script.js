const STORAGE_KEY = "datapulse_estado_v1";

const NEGOCIOS_INICIAIS = [
  {
    id: "clinica-vida",
    nome: "Clínica Vida & Saúde",
    periodo: "Nov/2026",
    lancamentos: [
      { data: "10/11/2026", categoria: "Consultas", tipo: "RECEITA", valor: 4500.0 },
      { data: "12/11/2026", categoria: "Insumos", tipo: "DESPESA", valor: 1200.5 },
      { data: "15/11/2026", categoria: "Simples Nacional", tipo: "IMPOSTO", valor: 450.0 }
    ]
  },
  {
    id: "lab-jm",
    nome: "Laboratório JM Protética",
    periodo: "Nov/2026",
    lancamentos: [
      { data: "05/11/2026", categoria: "Próteses Fixas", tipo: "RECEITA", valor: 6800.0 },
      { data: "09/11/2026", categoria: "Resinas & Cerâmica", tipo: "DESPESA", valor: 1850.0 },
      { data: "14/11/2026", categoria: "Entregas & Logística", tipo: "DESPESA", valor: 420.0 },
      { data: "20/11/2026", categoria: "ISS / Tributos", tipo: "IMPOSTO", valor: 540.0 }
    ]
  }
];

function clonarNegociosIniciais() {
  return JSON.parse(JSON.stringify(NEGOCIOS_INICIAIS));
}

function carregarEstadoSalvo() {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (!bruto) {
      return {
        negocios: clonarNegociosIniciais(),
        negocioAtivoId: NEGOCIOS_INICIAIS[0].id
      };
    }
    const parsed = JSON.parse(bruto);
    if (!Array.isArray(parsed.negocios) || parsed.negocios.length === 0) {
      return {
        negocios: clonarNegociosIniciais(),
        negocioAtivoId: NEGOCIOS_INICIAIS[0].id
      };
    }
    const existeAtivo = parsed.negocios.some((n) => n.id === parsed.negocioAtivoId);
    return {
      negocios: parsed.negocios,
      negocioAtivoId: existeAtivo ? parsed.negocioAtivoId : parsed.negocios[0].id
    };
  } catch (_err) {
    return {
      negocios: clonarNegociosIniciais(),
      negocioAtivoId: NEGOCIOS_INICIAIS[0].id
    };
  }
}

const estadoInicial = carregarEstadoSalvo();
let negocios = estadoInicial.negocios;
let negocioAtivoId = estadoInicial.negocioAtivoId;
let filtroAtual = "TODOS";
let ultimoModoFallback = false;

function salvarEstado() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ negocios, negocioAtivoId }));
  } catch (_err) {
    // Ignora caso o navegador bloqueie storage
  }
}

function getNegocioAtivo() {
  return negocios.find((n) => n.id === negocioAtivoId) || negocios[0];
}

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarPercentual(parte, total) {
  if (!total || total <= 0) return "0,0%";
  return `${((parte / total) * 100).toFixed(1).replace(".", ",")}%`;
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

function renderSeletorNegocios() {
  const select = document.getElementById("seletor-negocio");
  select.innerHTML = negocios
    .map(
      (n) =>
        `<option value="${n.id}" ${n.id === negocioAtivoId ? "selected" : ""}>${n.nome} (${n.periodo})</option>`
    )
    .join("");

  const ativo = getNegocioAtivo();
  document.getElementById("pill-negocio").textContent = ativo.nome;
  document.getElementById("pill-periodo").textContent = ativo.periodo;
}

function atualizarCards(totais) {
  document.getElementById("kpi-receitas").textContent = formatarMoeda(totais.receitas);
  document.getElementById("kpi-despesas").textContent = formatarMoeda(totais.despesas);
  document.getElementById("kpi-impostos").textContent = formatarMoeda(totais.impostos);
  document.getElementById("kpi-lucro").textContent = formatarMoeda(totais.lucroLiquido);

  document.getElementById("kpi-receitas-sub").textContent = "Base de entradas do período";
  document.getElementById("kpi-despesas-sub").textContent =
    `${formatarPercentual(totais.despesas, totais.receitas)} sobre as receitas`;
  document.getElementById("kpi-impostos-sub").textContent =
    `${formatarPercentual(totais.impostos, totais.receitas)} sobre as receitas`;
  document.getElementById("kpi-lucro-sub").textContent =
    `Margem líquida: ${formatarPercentual(totais.lucroLiquido, totais.receitas)}`;
}

function atualizarJsonPreview(negocio, totais, modoFallback) {
  const previewEl = document.getElementById("json-preview");
  if (!previewEl) return;

  const payload = {
    negocio_nome: negocio.nome,
    periodo: negocio.periodo,
    modo_resumo: modoFallback ? "FALLBACK_DETERMINISTICO" : "RESUMO_VALIDADO",
    total_receitas: totais.receitas,
    total_despesas: totais.despesas,
    total_impostos: totais.impostos,
    lucro_liquido: totais.lucroLiquido,
    total_lancamentos: negocio.lancamentos.length
  };

  previewEl.textContent = JSON.stringify(payload, null, 2);
}

function renderTabela() {
  const negocio = getNegocioAtivo();
  const tbody = document.getElementById("tabela-lancamentos");
  const filtrados =
    filtroAtual === "TODOS"
      ? negocio.lancamentos
      : negocio.lancamentos.filter((item) => item.tipo === filtroAtual);

  document.getElementById("contador-linhas").textContent =
    `${filtrados.length} de ${negocio.lancamentos.length} registro(s) em ${negocio.nome}`;

  if (filtrados.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" style="text-align:center; color:#94a3b8; padding:24px;">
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

function montarTextoRelatorio(negocio, totais, modoFallback) {
  if (modoFallback) {
    return (
      "A resposta da IA apresentou divergência numérica em relação aos indicadores calculados e foi bloqueada antes de ir para a tela. " +
      `Exibindo resumo oficial consolidado de ${negocio.nome} (${negocio.periodo}): ` +
      `receitas de ${formatarMoeda(totais.receitas)}, despesas de ${formatarMoeda(totais.despesas)}, ` +
      `impostos de ${formatarMoeda(totais.impostos)} e resultado líquido de ${formatarMoeda(totais.lucroLiquido)}.`
    );
  }

  return (
    `No período ${negocio.periodo}, ${negocio.nome} somou ${formatarMoeda(totais.receitas)} em receitas, ` +
    `${formatarMoeda(totais.despesas)} em despesas e ${formatarMoeda(totais.impostos)} em impostos, ` +
    `fechando com resultado líquido de ${formatarMoeda(totais.lucroLiquido)}.`
  );
}

function atualizarEstadoBotoesModo(simularDivergenciaIA) {
  const btnPadrao = document.getElementById("btn-padrao");
  const btnFallback = document.getElementById("btn-fallback");

  if (!btnPadrao || !btnFallback) return;

  if (simularDivergenciaIA) {
    btnFallback.classList.remove("btn-secondary");
    btnFallback.classList.add("btn-primary");

    btnPadrao.classList.remove("btn-primary");
    btnPadrao.classList.add("btn-secondary");
  } else {
    btnPadrao.classList.remove("btn-secondary");
    btnPadrao.classList.add("btn-primary");

    btnFallback.classList.remove("btn-primary");
    btnFallback.classList.add("btn-secondary");
  }
}

function processar(simularDivergenciaIA) {
  ultimoModoFallback = simularDivergenciaIA;
  const negocio = getNegocioAtivo();
  const totais = calcularTotais(negocio.lancamentos);

  atualizarCards(totais);
  atualizarJsonPreview(negocio, totais, simularDivergenciaIA);
  atualizarEstadoBotoesModo(simularDivergenciaIA);

  const box = document.getElementById("box-resumo");
  const badge = document.getElementById("origem-badge");
  const meta = document.getElementById("meta-validacao");
  const resumoEl = document.getElementById("texto-resumo");
  const sidebarModo = document.getElementById("sidebar-modo-label");

  if (simularDivergenciaIA) {
    box.classList.add("modo-fallback");
    badge.textContent = "FALLBACK_DETERMINISTICO";
    badge.className = "badge fallback";
    meta.textContent = "Divergência detectada • Resposta da IA bloqueada • Fallback ativo";
    if (sidebarModo) sidebarModo.textContent = "Fallback Determinístico";
  } else {
    box.classList.remove("modo-fallback");
    badge.textContent = "RESUMO_VALIDADO";
    badge.className = "badge";
    meta.textContent = "Cálculo determinístico conferido • Relatório pronto";
    if (sidebarModo) sidebarModo.textContent = "Resumo Validado";
  }

  resumoEl.textContent = montarTextoRelatorio(negocio, totais, simularDivergenciaIA);
}

function parsearValorMonetario(bruto) {
  if (!bruto) return NaN;
  const limpo = String(bruto)
    .replace(/R\$/gi, "")
    .replace(/\s+/g, "")
    .trim();

  if (limpo.includes(",") && limpo.includes(".")) {
    return parseFloat(limpo.replace(/\./g, "").replace(",", "."));
  }
  if (limpo.includes(",")) {
    return parseFloat(limpo.replace(",", "."));
  }
  return parseFloat(limpo);
}

function importarCsvTexto(texto) {
  const linhas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (linhas.length < 2) {
    return {
      adicionados: 0,
      ignorados: 0,
      duplicados: 0,
      erro: "CSV vazio ou sem linhas de dados."
    };
  }

  const separador = linhas[0].includes(";") ? ";" : ",";
  const cabecalho = linhas[0].split(separador).map((c) => c.trim().toLowerCase());

  const idxData = cabecalho.indexOf("data");
  const idxCategoria = cabecalho.indexOf("categoria");
  const idxTipo = cabecalho.indexOf("tipo");
  const idxValor = cabecalho.indexOf("valor");

  if (idxData === -1 || idxCategoria === -1 || idxTipo === -1 || idxValor === -1) {
    return {
      adicionados: 0,
      ignorados: 0,
      duplicados: 0,
      erro: "Cabeçalho inválido. Use: data,categoria,tipo,valor"
    };
  }

  const tiposValidos = new Set(["RECEITA", "DESPESA", "IMPOSTO"]);
  const negocio = getNegocioAtivo();
  const assinaturasExistentes = new Set(
    negocio.lancamentos.map(
      (item) => `${item.data}|${item.categoria.toLowerCase()}|${item.tipo}|${item.valor.toFixed(2)}`
    )
  );

  const novosLancamentos = [];
  let ignorados = 0;
  let duplicados = 0;

  for (let i = 1; i < linhas.length; i++) {
    const colunas = linhas[i].split(separador).map((c) => c.trim());
    const data = colunas[idxData] || "";
    const categoria = colunas[idxCategoria] || "";
    const tipo = (colunas[idxTipo] || "").toUpperCase();
    const valor = parsearValorMonetario(colunas[idxValor]);

    if (!data || !categoria || !tiposValidos.has(tipo) || Number.isNaN(valor) || valor <= 0) {
      ignorados++;
      continue;
    }

    const assinatura = `${data}|${categoria.toLowerCase()}|${tipo}|${valor.toFixed(2)}`;
    if (assinaturasExistentes.has(assinatura)) {
      duplicados++;
      continue;
    }

    assinaturasExistentes.add(assinatura);
    novosLancamentos.push({ data, categoria, tipo, valor });
  }

  if (novosLancamentos.length > 0) {
    negocio.lancamentos.push(...novosLancamentos);
    salvarEstado();
  }

  return { adicionados: novosLancamentos.length, ignorados, duplicados, erro: null };
}

function baixarArquivo(nomeArquivo, conteudo, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([conteudo], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.click();
  URL.revokeObjectURL(url);
}

function trocarAba(nomeAba) {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("ativo", btn.dataset.aba === nomeAba);
  });

  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("ativa", sec.id === `aba-${nomeAba}`);
  });
}

// Eventos
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => trocarAba(btn.dataset.aba));
});

document.getElementById("ir-para-simulador").addEventListener("click", () => {
  trocarAba("dashboard");
});

document.getElementById("seletor-negocio").addEventListener("change", (e) => {
  negocioAtivoId = e.target.value;
  salvarEstado();
  renderSeletorNegocios();
  renderTabela();
  processar(ultimoModoFallback);
});

document.getElementById("form-novo-negocio").addEventListener("submit", (event) => {
  event.preventDefault();
  const nome = document.getElementById("novo-negocio-nome").value.trim();
  const periodo = document.getElementById("novo-negocio-periodo").value.trim();
  if (!nome || !periodo) return;

  const id = `${nome.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
  negocios.push({ id, nome, periodo, lancamentos: [] });
  negocioAtivoId = id;
  salvarEstado();

  renderSeletorNegocios();
  renderTabela();
  processar(ultimoModoFallback);
  event.target.reset();
  document.getElementById("status-csv").textContent =
    `Negócio "${nome}" criado e salvo. Adicione lançamentos ou importe um .csv para gerar o relatório.`;
});

document.getElementById("input-csv").addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  const statusEl = document.getElementById("status-csv");
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const resultado = importarCsvTexto(String(e.target.result || ""));
    if (resultado.erro) {
      statusEl.textContent = resultado.erro;
      return;
    }

    renderTabela();
    processar(ultimoModoFallback);

    const avisos = [];
    if (resultado.duplicados > 0) avisos.push(`${resultado.duplicados} duplicado(s) ignorado(s)`);
    if (resultado.ignorados > 0) avisos.push(`${resultado.ignorados} inválido(s) ignorado(s)`);

    statusEl.textContent =
      `Importado "${file.name}": ${resultado.adicionados} novo(s) lançamento(s)` +
      (avisos.length > 0 ? ` (${avisos.join(", ")}).` : ".");
    event.target.value = "";
  };
  reader.readAsText(file, "UTF-8");
});

document.getElementById("btn-csv-exemplo").addEventListener("click", () => {
  const exemploCsv = [
    "data,categoria,tipo,valor",
    "03/12/2026,Serviços Mensais,RECEITA,5200.00",
    "07/12/2026,Energia & Internet,DESPESA,640.00",
    "11/12/2026,Simples Nacional,IMPOSTO,520.00"
  ].join("\n");
  baixarArquivo("modelo-lancamentos-datapulse.csv", exemploCsv, "text/csv;charset=utf-8");
});

document.getElementById("btn-limpar-lancamentos").addEventListener("click", () => {
  const negocio = getNegocioAtivo();
  negocio.lancamentos = [];
  salvarEstado();
  renderTabela();
  processar(ultimoModoFallback);
  document.getElementById("status-csv").textContent =
    `Lançamentos de "${negocio.nome}" limpos.`;
});

document.getElementById("btn-resetar-exemplos").addEventListener("click", () => {
  negocios = clonarNegociosIniciais();
  negocioAtivoId = negocios[0].id;
  filtroAtual = "TODOS";
  document.querySelectorAll(".filtro-btn").forEach((b) => {
    b.classList.toggle("ativo", b.dataset.filtro === "TODOS");
  });
  salvarEstado();
  renderSeletorNegocios();
  renderTabela();
  processar(false);
  document.getElementById("status-csv").textContent =
    "Dados de exemplo restaurados para o estado inicial.";
});

document.getElementById("btn-baixar-relatorio").addEventListener("click", (event) => {
  const botao = event.currentTarget;
  botao.classList.add("clique-ativo");
  setTimeout(() => {
    botao.classList.remove("clique-ativo");
  }, 260);

  const negocio = getNegocioAtivo();
  const totais = calcularTotais(negocio.lancamentos);
  const textoResumo = montarTextoRelatorio(negocio, totais, ultimoModoFallback);

  const linhasDetalhe = negocio.lancamentos
    .map((l) => `- [${l.data}] ${l.tipo} | ${l.categoria}: ${formatarMoeda(l.valor)}`)
    .join("\n");

  const relatorio = [
    `RELATÓRIO CONSOLIDADO — DATAPULSE`,
    `Negócio: ${negocio.nome}`,
    `Período: ${negocio.periodo}`,
    `Modo: ${ultimoModoFallback ? "FALLBACK_DETERMINISTICO" : "RESUMO_VALIDADO"}`,
    `----------------------------------------`,
    `Receitas:          ${formatarMoeda(totais.receitas)}`,
    `Despesas:          ${formatarMoeda(totais.despesas)}`,
    `Impostos:          ${formatarMoeda(totais.impostos)}`,
    `Resultado Líquido: ${formatarMoeda(totais.lucroLiquido)}`,
    `----------------------------------------`,
    `Resumo:`,
    textoResumo,
    `----------------------------------------`,
    `Lançamentos (${negocio.lancamentos.length}):`,
    linhasDetalhe || "(nenhum lançamento)"
  ].join("\n");

  baixarArquivo(`relatorio-${negocio.id}.txt`, relatorio);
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

  const negocio = getNegocioAtivo();
  negocio.lancamentos.push({ data, categoria, tipo, valor });
  salvarEstado();
  renderTabela();
  processar(ultimoModoFallback);
  event.target.reset();
});

// Inicialização
renderSeletorNegocios();
renderTabela();
processar(false);