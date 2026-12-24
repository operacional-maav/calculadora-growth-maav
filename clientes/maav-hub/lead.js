// ============================================================================
// CONTATO E MEDIÇÃO
// - Envia nome, WhatsApp e a simulação para CONFIG.leadDestino (script.js).
// - Avisa o Google Tag Manager, pelo dataLayer, sobre três momentos:
//   calculadora_inicio, calculadora_contato e calculadora_lead.
//   Nenhum dado pessoal vai no dataLayer.
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  const evento = (event) => (window.dataLayer = window.dataLayer || []).push({ event });

  document.querySelector(".inputs-panel").addEventListener("input", () => evento("calculadora_inicio"), { once: true });
  document.getElementById("cta-whatsapp").addEventListener("click", () => evento("calculadora_contato"));

  const form = document.getElementById("leadForm");
  const status = document.getElementById("leadStatus");
  const botao = form.querySelector("button");
  const oficial = location.hostname === CONFIG.enderecoOficial;

  // Sem destino, o visitante real não vê um formulário que não grava nada.
  if (!CONFIG.leadDestino && oficial) return;
  form.hidden = false;
  document.getElementById("contato").classList.add("com-form");

  const avisar = (texto, tipo) => {
    status.textContent = texto;
    status.className = `lead-status ${tipo}`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim();
    const whatsapp = form.whatsapp.value.replace(/\D/g, "");

    if (nome.length < 2) {
      avisar("Escreva seu nome.", "erro");
      form.nome.focus();
      return;
    }
    if (whatsapp.length < 10 || whatsapp.length > 13) {
      avisar("Confira o WhatsApp, com DDD.", "erro");
      form.whatsapp.focus();
      return;
    }
    if (!form.faturamento.value) {
      avisar("Escolha a faixa de faturamento.", "erro");
      form.faturamento.focus();
      return;
    }
    if (!CONFIG.leadDestino) {
      avisar("Prévia: o envio ainda não está ligado. Nada foi gravado.", "erro");
      return;
    }

    const utms = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith("utm_")));
    botao.disabled = true;
    avisar("Enviando...", "");
    try {
      const resposta = await fetch(CONFIG.leadDestino, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origem: "calculadora-growth", nome, whatsapp, faturamento: form.faturamento.value, pagina: location.pathname, ...utms, simulacao: window.maavSimulacao }),
      });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      avisar("Recebemos sua simulação. A Maav Hub vai falar com você pelo WhatsApp.", "ok");
      form.reset();
      evento("calculadora_lead");
    } catch (erro) {
      avisar("Não foi possível enviar agora. Tente de novo ou use o botão Conversar com a Maav Hub.", "erro");
    } finally {
      botao.disabled = false;
    }
  });
});
