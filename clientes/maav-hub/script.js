// ============================================================================
// CONFIGURAÇÃO DA CALCULADORA — MAAV HUB
// Números baseados nos benchmarks reais de growth da Maav Hub.
// Só mexa aqui se souber exatamente o que está mudando: estes valores
// controlam o resultado da simulação.
// ============================================================================
const CONFIG = {
  // Capacidade produtiva do time comercial (quantas pessoas são necessárias)
  capacidadeMqlPorSdrMes: 440,        // MQLs que 1 SDR consegue trabalhar por mês
  capacidadeOportunidadePorCloserMes: 80, // oportunidades que 1 Closer consegue atender por mês

  // Link do botão "CONVERSAR COM A MAAV HUB"
  ctaUrl: "https://app.maavhub.com.br/widget/survey/qeMVFbrrjXCg5gPyIQaN",

  // Endereço (https) que recebe nome, WhatsApp e simulação em JSON, por POST.
  // Vazio = envio desligado: no endereço oficial o formulário não aparece.
  // Mesma função dos formulários do site: grava e repassa ao Mooving CRM.
  leadDestino: "https://qhxopnmzpbzziuglpxus.supabase.co/functions/v1/lead",
  enderecoOficial: "calculadora.maavhub.com.br",

  // Meio das faixas de referência mostradas na página. Usado para apontar
  // qual taxa traz mais vendas se chegar à média.
  referencias: {
    taxaAgend: { nome: "taxa de agendamento", media: 11 },  // faixa de 7% a 15%
    taxaComp: { nome: "taxa de comparecimento", media: 55 }, // faixa de 40% a 70%
    taxaConv: { nome: "taxa de conversão", media: 42 },      // faixa de 25% a 60%
  },
};
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("cta-whatsapp").href = CONFIG.ctaUrl;
  document.getElementById("sdrCapacityNote").textContent = `${CONFIG.capacidadeMqlPorSdrMes} MQLs/mês por SDR.`;
  document.getElementById("closerCapacityNote").textContent = `${CONFIG.capacidadeOportunidadePorCloserMes} oportunidades/mês por Closer.`;

  const state = {
    investimento: 10000,
    custoMql: 45,
    taxaAgend: 7,
    taxaComp: 59,
    taxaConv: 48,
    ticketMedio: 60000,
    custoTime: 0,
  };

  const controls = [
    { range: "rangeInvestimento", num: "numInvestimento", fill: "fillInvestimento", tooltip: "tooltipInvestimento", key: "investimento", format: (v) => `R$ ${v.toLocaleString("pt-BR")}` },
    { range: "rangeCustoMql", num: "numCustoMql", fill: "fillCustoMql", tooltip: "tooltipCustoMql", key: "custoMql", format: (v) => `R$ ${v.toLocaleString("pt-BR")}` },
    { range: "rangeTaxaAgend", num: "numTaxaAgend", fill: "fillTaxaAgend", tooltip: "tooltipTaxaAgend", key: "taxaAgend", format: (v) => `${v}%` },
    { range: "rangeTaxaComp", num: "numTaxaComp", fill: "fillTaxaComp", tooltip: "tooltipTaxaComp", key: "taxaComp", format: (v) => `${v}%` },
    { range: "rangeTaxaConv", num: "numTaxaConv", fill: "fillTaxaConv", tooltip: "tooltipTaxaConv", key: "taxaConv", format: (v) => `${v}%` },
    { range: "rangeTicketMedio", num: "numTicketMedio", fill: "fillTicketMedio", tooltip: "tooltipTicketMedio", key: "ticketMedio", format: (v) => `R$ ${v.toLocaleString("pt-BR")}` },
    { range: "rangeCustoTime", num: "numCustoTime", fill: "fillCustoTime", tooltip: "tooltipCustoTime", key: "custoTime", format: (v) => `R$ ${v.toLocaleString("pt-BR")}` },
  ];

  function pct(rangeEl) {
    return ((rangeEl.value - rangeEl.min) / (rangeEl.max - rangeEl.min)) * 100;
  }

  controls.forEach(({ range, num, fill, tooltip, key, format }) => {
    const rEl = document.getElementById(range);
    const nEl = document.getElementById(num);
    const fEl = document.getElementById(fill);
    const tEl = document.getElementById(tooltip);

    function updateTooltip(value) {
      tEl.textContent = format(+value);
      const percent = pct(rEl);
      tEl.style.left = `calc(${percent}% + ${(0.5 - percent / 100) * 22}px)`;
    }

    function fromRange() {
      nEl.value = rEl.value;
      state[key] = +rEl.value;
      fEl.style.width = pct(rEl) + "%";
      updateTooltip(rEl.value);
      calculate();
    }

    // Enquanto a pessoa digita, o texto do campo não é alterado; o ajuste ao
    // mínimo e ao máximo só é escrito no campo quando ela termina (change).
    function fromNum(event) {
      const raw = nEl.value.toString().replace(/\D/g, "");
      const digitando = event.type === "input";
      if (digitando && raw === "") return;
      let v = Math.max(+rEl.min, Math.min(+rEl.max, +raw || 0));
      rEl.value = v;
      if (!digitando) nEl.value = v;
      state[key] = v;
      fEl.style.width = pct(rEl) + "%";
      updateTooltip(v);
      calculate();
    }

    rEl.addEventListener("input", fromRange);
    nEl.addEventListener("input", fromNum);
    nEl.addEventListener("change", fromNum);

    rEl.value = state[key];
    nEl.value = state[key];
    fEl.style.width = pct(rEl) + "%";
    updateTooltip(state[key]);
  });

  function fmtBRL(n) {
    return Math.round(n).toLocaleString("pt-BR");
  }

  // Quantidades abaixo de 10 aparecem com uma casa decimal, porque são médias
  // por mês: 3,1 vendas não é o mesmo que 4.
  function fmtQtd(n) {
    if (n > 0 && n < 0.05) return "menos de 0,1";
    return n.toLocaleString("pt-BR", { maximumFractionDigits: n < 9.95 ? 1 : 0 });
  }

  function fmtVezes(n) {
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function texto(id, valor) {
    document.getElementById(id).textContent = valor;
  }

  function updateRetorno(faturamento, vendas) {
    const { investimento, custoTime } = state;
    const linha = document.getElementById("retornoLinha");
    const total = investimento + custoTime;

    linha.hidden = custoTime === 0;
    if (custoTime === 0) {
      texto("cacNote", "Mídia para cada venda");
      texto("retornoNote", "Informe o custo do time para ver o retorno sobre mídia e time juntos.");
      return;
    }

    const retorno = faturamento / total;
    const badge = document.getElementById("retornoBadge");
    badge.className = `roas-badge ${retorno >= 1 ? "positive" : "negative"}`;
    badge.textContent = retorno >= 1 ? "Cobre mídia e time" : "Não cobre mídia e time";
    texto("retornoRes", fmtVezes(retorno));
    texto("retornoNote", "Não desconta o custo do produto, impostos e outras despesas.");
    texto("cacNote", `Mídia para cada venda. Com o time: R$ ${fmtBRL(total / vendas)}`);
  }

  function updateFunil(etapas) {
    const topo = etapas[0].valor;
    etapas.forEach(({ sufixo, valor }) => {
      texto(`funil${sufixo}`, fmtQtd(valor));
      document.getElementById(`bar${sufixo}`).style.width = `${Math.max(1, (valor / topo) * 100)}%`;
    });
  }

  function updateGanho(vendas) {
    // Como as taxas se multiplicam, levar uma taxa de A para B multiplica as
    // vendas por B/A. O maior ganho é a taxa mais distante da referência.
    const [chave, ref] = Object.entries(CONFIG.referencias)
      .sort(([a, ra], [b, rb]) => rb.media / state[b] - ra.media / state[a])[0];
    const fator = ref.media / state[chave];

    if (fator <= 1) {
      texto("ganhoTitulo", "Trazer mais leads qualificados");
      texto("ganhoTexto", "Suas três taxas já estão no meio da faixa de referência ou acima dele. Para vender mais, aumente o investimento ou reduza o custo por lead qualificado.");
      return;
    }
    const nome = ref.nome.charAt(0).toUpperCase() + ref.nome.slice(1);
    texto("ganhoTitulo", `${nome}: de ${state[chave]}% para ${ref.media}%`);
    texto("ganhoTexto", `Chegando ao meio da faixa de referência, com o mesmo investimento, suas vendas passariam de ${fmtQtd(vendas)} para ${fmtQtd(vendas * fator)} por mês.`);
  }

  function updateFaixaAgendamento() {
    const t = state.taxaAgend;
    const atual = t <= 6 ? "abaixo" : t <= 15 ? "media" : "acima";
    document.querySelectorAll("[data-faixa]").forEach((el) => {
      el.classList.toggle("atual", el.dataset.faixa === atual);
    });
  }

  function calculate() {
    const { investimento, custoMql, taxaAgend, taxaComp, taxaConv, ticketMedio } = state;

    const mql = investimento / custoMql;
    const agendamentos = mql * (taxaAgend / 100);
    const oportunidades = agendamentos * (taxaComp / 100);
    const vendas = oportunidades * (taxaConv / 100);

    const faturamento = vendas * ticketMedio;
    const custoPorAgendamento = investimento / agendamentos;
    const cac = investimento / vendas;
    const roas = faturamento / investimento;
    const sdrs = Math.ceil(mql / CONFIG.capacidadeMqlPorSdrMes);
    const closers = Math.ceil(oportunidades / CONFIG.capacidadeOportunidadePorCloserMes);

    texto("faturamentoRes", fmtBRL(faturamento));
    texto("vendasRes", fmtQtd(vendas));
    texto("custoAgendRes", fmtBRL(custoPorAgendamento));
    texto("cacRes", fmtBRL(cac));
    texto("roasRes", fmtVezes(roas));
    texto("sdrsRes", fmtBRL(sdrs));
    texto("closersRes", fmtBRL(closers));

    updateRetorno(faturamento, vendas);
    updateFunil([
      { sufixo: "Mql", valor: mql },
      { sufixo: "Agend", valor: agendamentos },
      { sufixo: "Comp", valor: oportunidades },
      { sufixo: "Vendas", valor: vendas },
    ]);
    updateGanho(vendas);
    updateFaixaAgendamento();

    // Fica disponível para o lead.js enviar junto com o contato.
    window.maavSimulacao = {
      entradas: { ...state },
      resultados: { mql, agendamentos, oportunidades, vendas, faturamento, custoPorAgendamento, cac, roas, sdrs, closers },
    };
  }

  calculate();
});
