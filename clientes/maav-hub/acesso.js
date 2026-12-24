/* Acesso às ferramentas: a pessoa se cadastra na página de apresentação, o cadastro é gravado e só então a ferramenta abre.
   No fim, a aplicação para o diagnóstico já vem com os dados do cadastro.
   - A classe "tem-acesso" no <html> troca a apresentação (.so-lp) pela ferramenta (.so-uso). Quem volta não preenche de novo.
   - window.ACESSO_CFG: { slug, nome, destino }. O destino só responde 2xx depois de gravar e ignora id repetido.
   - Este arquivo também é usado, em cópia, na Calculadora de Growth (repositório calculadora-growth-maav). */
(function () {
  "use strict";
  var CFG = Object.assign({ destino: "/api/lead" }, window.ACESSO_CFG), RAIZ = document.documentElement;
  var CH = "maav-acesso", FILA = "maav-acesso-fila", AGENDA = "https://app.maavhub.com.br/widget/booking/AFNvsvYbaat46YYcXY6j", POLITICA = "https://www.maav.com.br/politicaprivacidade";
  var OP = {
    papel: ["Sócio ou dono", "Diretor ou gerente comercial", "Marketing", "Vendedor ou pré-vendas", "Outro"],
    vendedores: ["Só eu", "2 a 5", "6 a 10", "11 a 30", "Mais de 30"],
    faturamento: ["Até R$ 20 mil", "R$ 20 mil a R$ 30 mil", "R$ 30 mil a R$ 40 mil", "R$ 40 mil a R$ 70 mil", "R$ 70 mil a R$ 100 mil", "R$ 100 mil a R$ 250 mil", "R$ 250 mil a R$ 500 mil", "Acima de R$ 500 mil"],
    segmento: ["Consórcio", "Imobiliário", "Seguros / financeiro", "Serviços B2B", "Educação", "Outro"]
  };
  var DADOS = ["nome", "whatsapp", "email", "empresa", "papel", "vendedores", "faturamento"];
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var le = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var poe = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } };
  var ev = function (event, x) { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: event, ferramenta: CFG.slug }, x)); };
  var novoId = function () { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(16).slice(2); };
  var fone = function (v) { var d = String(v || "").replace(/\D/g, ""); return d.length > 11 && d.indexOf("55") === 0 ? d.slice(2) : d; };
  var fonar = function (v) { var d = fone(v).slice(0, 11), k = d.length > 10 ? 7 : 6; return !d ? "" : d.length < 3 ? "(" + d : "(" + d.slice(0, 2) + ") " + (d.length <= k ? d.slice(2) : d.slice(2, k) + "-" + d.slice(k)); };
  var suave = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; };

  // Origem da visita: a última que chegou com UTM nesta sessão.
  var origem = (function () {
    var q = new URLSearchParams(location.search), o = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(function (k) { if (q.get(k)) o[k] = q.get(k).slice(0, 300); });
    try { if (Object.keys(o).length) sessionStorage.setItem("maav-origem", JSON.stringify(o)); else o = JSON.parse(sessionStorage.getItem("maav-origem") || "{}"); } catch (e) { /* segue com a da página */ }
    return o;
  })();

  /* ---------- envio ---------- */
  // Só dá certo com 2xx. O erro leva o status (0 = sem resposta) e o campo recusado, se houver.
  async function manda(p) {
    var r;
    try { r = await fetch(CFG.destino, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined, body: JSON.stringify(p) }); } catch (e) { throw { status: 0 }; }
    var x = await r.json().catch(function () { return {}; });
    if (!r.ok) throw { status: r.status, campo: x.erro };
    return x;
  }
  var passageiro = function (e) { return !e.status || e.status >= 500; };
  async function mandaDuas(p) {
    try { return await manda(p); } catch (e) { if (!passageiro(e)) throw e; await new Promise(function (f) { setTimeout(f, 1200); }); return manda(p); }
  }
  // O que não foi gravado fica guardado aqui e é enviado de novo nas próximas visitas, com o mesmo id.
  function enfileira(p) { poe(FILA, (le(FILA) || []).filter(function (x) { return x.id !== p.id; }).concat(p).slice(-10)); }
  var esvaziando = false;
  async function esvazia() {
    if (esvaziando) return; esvaziando = true;
    for (var p of le(FILA) || []) {
      try { var x = await manda(p); if (p.acesso) { gravou(p, x); } } catch (e) { if (passageiro(e) || e.status === 429) break; }
      poe(FILA, (le(FILA) || []).filter(function (y) { return y.id !== p.id; }));
    }
    esvaziando = false;
  }
  function gravou(p, x) {
    if (window.maavEvento) maavEvento("lead", { formulario: "ferramenta-" + p.ferramenta, mql: !!x.mql });
    ev("ferramenta_lead", { event_id: p.id });
  }

  /* ---------- quem é ---------- */
  var A = le(CH); if (!A || !A.c || !A.c.whatsapp) A = null;
  var pagina = function () { return location.host === "www.maav.com.br" ? location.pathname : location.origin + location.pathname; };
  function corpo(c, x) {
    var d = {}; DADOS.forEach(function (k) { d[k] = c[k] || null; }); d.whatsapp = "55" + fone(c.whatsapp);
    return Object.assign({ id: novoId(), data: new Date().toISOString() }, d, { consentimento: true, contato_comercial: !!c.contato_comercial, textos_aceitos: c.textos || [], origem: origem, pagina: pagina() }, x);
  }

  /* ---------- formulários ---------- */
  var OBRIGA = "Escolha uma opção.";
  var R = {
    nome: function (v) { return v.length > 1 ? "" : "Escreva seu nome."; },
    whatsapp: function (v) { return /^[1-9]\d{9,10}$/.test(fone(v)) ? "" : "Digite o WhatsApp com DDD."; },
    email: function (v) { return !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Digite um e-mail válido ou deixe em branco."; },
    empresa: function (v) { return v.length > 1 ? "" : "Escreva o nome da empresa."; },
    papel: function (v) { return v ? "" : OBRIGA; }, vendedores: function (v) { return v ? "" : OBRIGA; }, faturamento: function (v) { return v ? "" : OBRIGA; }, segmento: function (v) { return v ? "" : OBRIGA; }
  };
  var seletor = function (id, k, l, v) { return '<div class="mx-c"><label for="' + id + k + '">' + l + '</label><select id="' + id + k + '" name="' + k + '"><option value="">Escolha</option>' + OP[k].map(function (o) { return "<option" + (o === v ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></div>"; };
  var caixa = function (id, k, l, v, at) { return '<div class="mx-c"><label for="' + id + k + '">' + l + '</label><input id="' + id + k + '" name="' + k + '" value="' + esc(v) + '" data-clarity-mask="true" ' + at + "></div>"; };
  function campos(id, c) {
    c = c || {};
    return '<div class="mx-g">' + caixa(id, "nome", "Nome", c.nome, 'autocomplete="name" autocapitalize="words" maxlength="120" placeholder="Seu nome"') + caixa(id, "whatsapp", "WhatsApp", fonar(c.whatsapp), 'type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="(00) 00000-0000"')
      + caixa(id, "empresa", "Empresa", c.empresa, 'autocomplete="organization" maxlength="160" placeholder="Nome da empresa"') + caixa(id, "email", 'E-mail <span class="mx-o">(opcional)</span>', c.email, 'type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="160" placeholder="voce@empresa.com.br"')
      + seletor(id, "papel", "O seu papel", c.papel) + seletor(id, "vendedores", "Quantos vendem", c.vendedores) + '<div class="mx-l">' + seletor(id, "faturamento", "Faturamento mensal da empresa", c.faturamento) + "</div></div>";
  }
  function acusa(c, t) {
    var cx = c.closest(".mx-ck") || c.closest(".mx-c"), p = cx.nextElementSibling && cx.nextElementSibling.matches(".mx-e") ? cx.nextElementSibling : cx.querySelector(".mx-e");
    if (!p) { p = document.createElement("p"); p.className = "mx-e"; p.id = "e-" + c.id; if (cx.matches(".mx-ck")) cx.after(p); else cx.append(p); c.setAttribute("aria-describedby", p.id); }
    p.textContent = t; c.setAttribute("aria-invalid", t ? "true" : "false");
  }
  var valor = function (f, k) { return f.elements[k] ? f.elements[k].value.trim() : ""; };
  function confere(f) {
    var ruim = null;
    Object.keys(R).forEach(function (k) { var c = f.elements[k]; if (!c) return; var t = R[k](c.value.trim()); acusa(c, t); if (t && !ruim) ruim = c; });
    var ok = f.elements.consentimento; if (ok) { acusa(ok, ok.checked ? "" : "Marque para abrir a ferramenta."); if (!ok.checked && !ruim) ruim = ok; }
    if (ruim) { if (ruim.closest("[hidden]")) ruim.closest("[hidden]").hidden = false; ruim.focus(); }
    return !ruim;
  }
  function liga(f) {
    f.addEventListener("input", function (e) {
      var t = e.target;
      if (t.name === "whatsapp" && t.selectionStart === t.value.length) t.value = fonar(t.value);
      if (t.getAttribute("aria-invalid") === "true" && R[t.name]) acusa(t, R[t.name](t.value.trim()));
    });
    f.addEventListener("change", function (e) { var t = e.target; if (t.name === "consentimento" && t.checked) acusa(t, ""); else if (R[t.name] && t.value) acusa(t, R[t.name](t.value.trim())); });
  }
  var le1 = function (f) { var c = {}; DADOS.forEach(function (k) { c[k] = valor(f, k); }); c.whatsapp = fone(c.whatsapp); c.email = c.email.toLowerCase(); return c; };
  function ocupa(f, sim, texto) { var b = $("[type=submit]", f); f.setAttribute("aria-busy", String(sim)); b.disabled = sim; if (sim) { b.dataset.t = b.innerHTML; b.textContent = texto; } else if (b.dataset.t) b.innerHTML = b.dataset.t; }
  function recusa(f, e) { var c = e.status === 400 && f.elements[e.campo]; if (!c || !R[e.campo]) return false; acusa(c, e.campo === "whatsapp" ? "Confira o WhatsApp com DDD." : "Confira este campo."); c.focus(); return true; }

  /* ---------- cadastro, antes da ferramenta ---------- */
  function abre(foco) {
    RAIZ.classList.add("tem-acesso"); document.querySelectorAll("link[data-quando]").forEach(function (l) { l.media = l.dataset.quando === "uso" ? "all" : "not all"; });
    quem(); dispatchEvent(new Event("maav-acesso"));
    if (foco) { scrollTo(0, 0); var h = $(".so-uso [data-foco]") || $(".so-uso h1, .so-uso h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } dispatchEvent(new Event("scroll")); }
  }
  function quem() {
    var q = $("#mx-quem"); if (!q || !A) return;
    q.innerHTML = '<span>Acesso liberado para <b data-clarity-mask="true">' + esc(A.c.nome.split(/\s+/)[0]) + '</b>.</span> <button type="button">Usar outro cadastro</button>'; q.hidden = false;
    $("button", q).onclick = function () { try { localStorage.removeItem(CH); } catch (e) { /* nada guardado */ } location.reload(); };
  }
  var f = $("#acesso");
  if (f) {
    $("[data-campos]", f).innerHTML = campos("a-");
    liga(f); var id = novoId(), viu = false;
    f.addEventListener("focusin", function () { if (!viu) { viu = true; ev("ferramenta_captura"); } });
    var msg = $(".mx-m", f);
    f.addEventListener("submit", async function (e) {
      e.preventDefault(); if (f.getAttribute("aria-busy") === "true") return;
      msg.hidden = true; if (!confere(f)) return;
      var c = le1(f); c.contato_comercial = f.elements.contato_comercial.checked;
      c.textos = ["#a-t1"].concat(c.contato_comercial ? ["#a-t2"] : []).map(function (s) { return $(s).textContent.trim(); });
      var p = corpo(c, { id: id, ferramenta: CFG.slug, ferramenta_nome: CFG.nome, acesso: true });
      ocupa(f, true, "Gravando o seu cadastro");
      try {
        var x = await mandaDuas(p); A = { c: c, em: p.data }; poe(CH, A); gravou(p, x); ocupa(f, false); abre(true);
      } catch (er) {
        ocupa(f, false); if (recusa(f, er)) return;
        // A falha é nossa: a pessoa não fica presa, e nada diz que o cadastro deu certo.
        msg.innerHTML = "<b>Não conseguimos gravar o seu cadastro agora.</b> Os seus dados continuam aqui. Tente de novo ou abra a ferramenta mesmo assim: vamos tentar gravar outra vez mais tarde.<button type=\"button\">Abrir a ferramenta mesmo assim</button>"; msg.hidden = false; msg.scrollIntoView({ block: "nearest" });
        $("button", msg).onclick = function () { enfileira(p); A = { c: c, em: p.data }; poe(CH, A); ev("ferramenta_abertura_sem_gravar"); abre(true); };
      }
    });
  }

  /* ---------- aplicação para o diagnóstico, no fim ---------- */
  var SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var agenda = function (mql) { return mql ? '<a class="mx-b" href="' + AGENDA + '" target="_blank" rel="noopener">Já escolher um horário' + SETA + "</a>" : ""; };
  function aplicacao(mostra) {
    var s = $("#aplicacao"); if (!s) return; s.hidden = !mostra; if (!mostra || s.dataset.ok) return; s.dataset.ok = "1";
    var c = (A && A.c) || {}, ja = A && A.aplicou;
    var topo = '<div><h2>Aplicação para o <b>diagnóstico da Maav</b></h2><p>Você já tem o resultado. No diagnóstico, um estrategista da Maav analisa a sua operação com você, acha a causa e mostra por onde começar.</p><ol><li><b>Você envia a aplicação.</b> Os dados do cadastro e o resultado da ferramenta já vão juntos.</li><li><b>A gente analisa.</b> Canais, funil e time comercial, antes da conversa.</li><li><b>Falamos com você.</b> Em até 1 dia útil, pelo WhatsApp.</li></ol></div>';
    if (ja) { s.innerHTML = '<div class="mx-ap">' + topo + '<div class="mx-f mx-ok"><h3>A sua aplicação já foi recebida</h3><p>Enviada em ' + new Date(ja.em).toLocaleDateString("pt-BR") + ". Retornamos em até 1 dia útil, pelo WhatsApp que você informou.</p>" + agenda(ja.mql) + "</div></div>"; return; }
    s.innerHTML = '<div class="mx-ap">' + topo + '<form class="mx-f" novalidate><h3>Confira e envie</h3>'
      + (A ? '<div class="mx-r" data-clarity-mask="true"><p><b>' + esc(c.nome) + "</b>, " + esc(c.empresa) + "<br>" + esc(fonar(c.whatsapp)) + (c.email ? "<br>" + esc(c.email) : "") + "<br>" + esc(c.papel) + ". Vendedores: " + esc(c.vendedores).toLowerCase() + ".<br>Faturamento: " + esc(c.faturamento) + '.</p><button type="button">Corrigir</button></div>' : "")
      + "<div data-dados" + (A ? " hidden" : "") + ">" + campos("d-", c) + "</div>" + seletor("d-", "segmento", "O que a empresa vende")
      + '<div class="mx-c"><label for="d-obj">O que você quer resolver primeiro? <span class="mx-o">(opcional)</span></label><textarea id="d-obj" name="objetivo" rows="3" maxlength="500" placeholder="Escreva em uma frase"></textarea></div>'
      + '<button class="mx-b" type="submit">Enviar minha aplicação' + SETA + '</button><p class="mx-m" role="alert" hidden></p><p class="mx-n">Ao enviar, você pede que a Maav fale com você pelo WhatsApp sobre o diagnóstico, conforme a <a href="' + POLITICA + '" target="_blank" rel="noopener">Política de Privacidade</a>.</p></form></div>';
    var g = $("form", s), m = $(".mx-m", g), idA = novoId(), co = $(".mx-r button", g); liga(g);
    if (co) co.onclick = function () { $(".mx-r", g).hidden = true; $("[data-dados]", g).hidden = false; $("#d-nome").focus(); };
    var viuA = false; g.addEventListener("focusin", function () { if (!viuA) { viuA = true; ev("ferramenta_cta", { destino: "aplicacao" }); } });
    g.addEventListener("submit", async function (e) {
      e.preventDefault(); if (g.getAttribute("aria-busy") === "true") return; m.hidden = true;
      if (!confere(g)) { if (!$("[data-dados]", g).hidden && co) $(".mx-r", g).hidden = true; return; }
      var n = le1(g), r = (window.ACESSO.resumo && window.ACESSO.resumo()) || {}, o = valor(g, "objetivo");
      n.textos = [$(".mx-n", g).textContent.trim()]; n.contato_comercial = true;
      var p = corpo(n, { id: idA, formulario: "diagnostico-site", segmento: valor(g, "segmento"), objetivo: o, respostas: r.respostas || null, resultado: r.resultado || null, abordagem_sdr: r.abordagem_sdr || null,
        resumo: ["Aplicação feita no fim da ferramenta: " + CFG.nome].concat(o ? ["Quer resolver primeiro: " + o] : [], r.texto ? ["Resultado na ferramenta: " + r.texto] : []) });
      ocupa(g, true, "Enviando");
      try {
        var x = await mandaDuas(p);
        if (window.maavEvento) maavEvento("lead", { formulario: "diagnostico-site", mql: !!x.mql }); ev("ferramenta_aplicacao", { event_id: idA });
        A = Object.assign(A || { em: p.data }, { c: Object.assign({}, (A && A.c) || {}, le1(g)), aplicou: { em: p.data, mql: !!x.mql } }); poe(CH, A);
        var k = document.createElement("div"); k.className = "mx-f mx-ok"; k.innerHTML = '<h3 tabindex="-1">Recebemos a sua aplicação</h3><p>Retornamos em até 1 dia útil, pelo WhatsApp que você informou.</p>' + agenda(x.mql); g.replaceWith(k); $("h3", k).focus({ preventScroll: true }); k.scrollIntoView({ block: "center", behavior: suave() });
      } catch (er) {
        ocupa(g, false); if (recusa(g, er)) { $("[data-dados]", g).hidden = false; return; }
        m.innerHTML = "<b>Não conseguimos enviar a sua aplicação agora.</b> Os dados continuam aqui. Tente de novo em instantes."; m.hidden = false;
      }
    });
  }

  window.ACESSO = {
    contato: function () { return A && A.c; },
    aplicacao: aplicacao,
    resumo: null, // a ferramenta coloca aqui uma função que devolve { texto, respostas, resultado, abordagem_sdr }
    /** Guarda, no mesmo contato, o resultado de quem abriu o relatório. Sem tela: se falhar, tenta de novo depois. */
    resultado: function (x) { if (!A) return; var p = corpo(A.c, Object.assign({}, x, { ferramenta: CFG.slug, ferramenta_nome: CFG.nome + " (resultado)" })); manda(p).catch(function (e) { if (passageiro(e) || e.status === 429) enfileira(p); }); }
  };
  if (A) abre(false);
  esvazia(); addEventListener("online", esvazia);
})();
