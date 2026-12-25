/* Acesso às ferramentas: a pessoa se cadastra na página de apresentação, o cadastro é gravado e só então a ferramenta abre.
   No fim, a aplicação para o diagnóstico já vem com os dados do cadastro.
   - A classe "tem-acesso" no <html> troca a apresentação (.so-lp) pela ferramenta (.so-uso). Quem volta não preenche de novo.
   - Versão de um nicho (só pelo link do anúncio): ACESSO_CFG leva também { versao, segmento }. A versão vai em todos os envios, e o segmento não é perguntado, mas vai no envio.
   - window.ACESSO_CFG: { slug, nome, destino, logo }. O destino só responde 2xx depois de gravar e ignora id repetido.
   - As perguntas abrem no padrão da Maav, em tela cheia: ver /assets/formulario/formulario.js, que precisa vir antes deste.
   - Link pessoal: quem já é lead recebe da equipe um link maav.com.br/m/<código>, que chega aqui com ?acesso=<código> e abre a ferramenta sem
     cadastro. O resultado vai para o contato pelo código (/api/m, função material); nenhum dado da pessoa vem para o navegador.
   - Este arquivo também é usado, em cópia, na Calculadora de Growth (repositório calculadora-growth-maav). */
(function () {
  "use strict";
  var CFG = Object.assign({ destino: "/api/lead", logo: "/assets/logos/maav-escuro.png" }, window.ACESSO_CFG), RAIZ = document.documentElement;
  var CH = "maav-acesso", FILA = "maav-acesso-fila", AGENDA = "https://app.maavhub.com.br/widget/booking/AFNvsvYbaat46YYcXY6j", POLITICA = "https://www.maav.com.br/politicaprivacidade";
  var DADOS = ["nome", "whatsapp", "email", "empresa", "papel", "vendedores", "faturamento", "segmento", "segmento_outro"];
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var le = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var poe = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } };
  var ev = function (event, x) { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: event, ferramenta: CFG.slug }, CFG.versao ? { versao: CFG.versao } : {}, x)); };
  var novoId = function () { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(16).slice(2); };
  var fone = function (v) { var d = String(v || "").replace(/\D/g, ""); return d.length > 11 && d.indexOf("55") === 0 ? d.slice(2) : d; };
  var fonar = function (v) { var d = fone(v).slice(0, 11), k = d.length > 10 ? 7 : 6; return !d ? "" : d.length < 3 ? "(" + d : "(" + d.slice(0, 2) + ") " + (d.length <= k ? d.slice(2) : d.slice(2, k) + "-" + d.slice(k)); };
  var suave = function () { return matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; };

  // Código do link pessoal, desta visita ou de uma dos últimos 90 dias.
  var PASSE = (function () {
    var u = new URL(location.href), c = u.searchParams.get("acesso"), ok = /^[a-z0-9]{10}$/;
    if (c !== null) { u.searchParams.delete("acesso"); try { history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) { /* o código fica no endereço */ } }
    if (ok.test(c || "")) { poe("maav-passe", { c: c, em: Date.now() }); return c; }
    var g = le("maav-passe"); return g && ok.test(g.c || "") && Date.now() - g.em < 90 * 864e5 ? g.c : null;
  })();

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
  // Última classificação da pessoa, em qualquer formulário: abre ou fecha a agenda (ver /assets/agenda.js).
  var MQL = null;
  function marca(mql) { MQL = !!mql; ["sessionStorage", "localStorage"].forEach(function (s) { try { window[s].setItem("maav-mql", mql ? "1" : "0"); } catch (e) { /* sem armazenamento */ } }); }
  function ehMql() { try { var v = localStorage.getItem("maav-mql"); if (v) return v === "1"; } catch (e) { /* sem armazenamento */ } return !!MQL; }
  function gravou(p, x) {
    marca(x.mql);
    if (window.maavEvento) maavEvento("lead", { formulario: "ferramenta-" + p.ferramenta + (p.versao ? "-" + p.versao : ""), mql: !!x.mql });
    ev("ferramenta_lead", { event_id: p.id });
  }

  /* ---------- quem é ---------- */
  var A = le(CH); if (!A || !A.c || !A.c.whatsapp) A = null;
  var pagina = function () { return location.host === "www.maav.com.br" ? location.pathname : location.origin + location.pathname; };
  function corpo(c, x) {
    var d = {}; DADOS.forEach(function (k) { d[k] = c[k] || null; }); d.whatsapp = "55" + fone(c.whatsapp);
    return Object.assign({ id: novoId(), data: new Date().toISOString() }, d, { consentimento: true, contato_comercial: !!c.contato_comercial, textos_aceitos: c.textos || [], origem: origem, pagina: pagina() }, CFG.versao ? { versao: CFG.versao } : {}, x);
  }

  /* ---------- formulários ---------- */
  var Q = window.maavPerguntas, LOGO = { src: CFG.logo, alt: "Maav" };
  // SEM_SEG: cadastro sem a pergunta do segmento, para as páginas de um nicho e para quem se cadastrou antes de ela existir.
  var SEM_SEG = [Q.nome, Object.assign({}, Q.email, { opcional: true, erro: "Digite um e-mail válido ou deixe em branco." }), Q.whatsapp, Q.papel, Q.empresa, Q.vendedores, Q.faturamento];
  var CAD = CFG.segmento ? SEM_SEG : SEM_SEG.slice(0, 5).concat(Q.segmento, SEM_SEG.slice(5));
  var le1 = function (d) { var c = {}; DADOS.forEach(function (k) { c[k] = d[k] || ""; }); c.whatsapp = fone(c.whatsapp); c.email = c.email.toLowerCase(); if (!c.segmento) { c.segmento = (A && A.c.segmento) || CFG.segmento || ""; c.segmento_outro = (A && A.c.segmento_outro) || ""; } return c; };
  var recusa = function (e) { return e.status === 400 && DADOS.indexOf(e.campo) >= 0 ? { campo: e.campo } : null; };

  /* ---------- cadastro, antes da ferramenta ---------- */
  function abre(foco) {
    RAIZ.classList.add("tem-acesso"); document.querySelectorAll("link[data-quando]").forEach(function (l) { l.media = l.dataset.quando === "uso" ? "all" : "not all"; });
    quem(); dispatchEvent(new Event("maav-acesso"));
    if (foco) { scrollTo(0, 0); var h = $(".so-uso [data-foco]") || $(".so-uso h1, .so-uso h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } dispatchEvent(new Event("scroll")); }
  }
  function quem() {
    var q = $("#mx-quem"); if (!q) return;
    if (!A) { q.innerHTML = "<span>Acesso liberado pelo link que você recebeu. O resultado fica ligado ao seu atendimento na Maav.</span>"; q.hidden = false; return; }
    q.innerHTML = '<span>Acesso liberado para <b data-clarity-mask="true">' + esc(A.c.nome.split(/\s+/)[0]) + '</b>.</span> <button type="button">Usar outro cadastro</button>'; q.hidden = false;
    $("button", q).onclick = function () { try { localStorage.removeItem(CH); } catch (e) { /* nada guardado */ } location.reload(); };
  }
  var f = $("#acesso");
  if (f) {
    var viu = false, envio = null;
    var cad = maavFormulario({
      logo: LOGO, titulo: "Cadastro para usar: " + CFG.nome, botao: "Abrir",
      perguntas: CAD.concat({ tipo: "aceite", titulo: "Para *terminar*", aceites: [
        { nome: "consentimento", obrigatorio: true, erro: "Marque para abrir a ferramenta.", texto: 'Aceito que a Maav guarde meus dados e as respostas que eu der nas ferramentas gratuitas, conforme a <a href="' + POLITICA + '" target="_blank" rel="noopener">Política de Privacidade</a>.' },
        { nome: "aceite_conteudo", texto: "Quero receber conteúdos e convites da Maav por e-mail e WhatsApp. Posso sair quando quiser. (Opcional)" },
        { nome: "contato_comercial", texto: "Quero que um especialista da Maav fale comigo pelo WhatsApp sobre o meu resultado. (Opcional)" }
      ] }),
      ao: function () { if (!viu) { viu = true; ev("ferramenta_captura"); } },
      enviar: async function (d) {
        var c = le1(d); c.contato_comercial = d.contato_comercial; c.textos = d.textos_aceitos;
        envio = corpo(c, { id: d.id, ferramenta: CFG.slug, ferramenta_nome: CFG.nome, acesso: true });
        var x = await mandaDuas(envio); A = { c: c, em: envio.data }; poe(CH, A); gravou(envio, x); return x;
      },
      fim: function () { return { fechar: function () { abre(true); } }; },
      // A falha é nossa: a pessoa não fica presa, e nada diz que o cadastro deu certo.
      falha: function (e) {
        return recusa(e) || { texto: "Não conseguimos gravar o seu cadastro agora. Suas respostas continuam aqui. Tente de novo ou abra a ferramenta mesmo assim: vamos tentar gravar outra vez mais tarde.", botao: { texto: "Abrir a ferramenta mesmo assim", acao: function () {
          var c = {}; DADOS.forEach(function (k) { c[k] = envio[k] || ""; }); c.whatsapp = fone(c.whatsapp); c.contato_comercial = envio.contato_comercial; c.textos = envio.textos_aceitos;
          enfileira(envio); A = { c: c, em: envio.data }; poe(CH, A); ev("ferramenta_abertura_sem_gravar"); abre(true);
        } } };
      }
    });
    $("button", f).onclick = function () { cad.abrir({ inicio: 1 }); };
  }

  /* ---------- aplicação para o diagnóstico, no fim ---------- */
  var SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  // Convite para quem é MQL. A avaliação é a do servidor (faturamento, cargo e tamanho do time): não prometer resultado nem dizer que alguém já analisou a empresa.
  function convite() {
    var cons = /cons[oó]rcio/i.test((CFG.versao || "") + (CFG.segmento || ""));
    return '<div><p class="mx-tag">Perfil avaliado pela inteligência da Maav</p><h2>' + (cons ? "A sua operação tem o perfil <b>das empresas de consórcio que ajudamos.</b>" : "A sua empresa tem o perfil <b>das empresas que ajudamos.</b>") + "</h2><p>Nossa inteligência avaliou as respostas do seu cadastro. Pelo perfil, queremos convidar você para um diagnóstico com um especialista da Maav.</p><ol><li><b>A sua operação em análise.</b> " + (cons ? "Origem dos leads, atendimento, funil e time de vendas de consórcio" : "Canais, funil e time comercial") + ", a partir do resultado desta ferramenta.</li><li><b>Os gargalos à vista.</b> Onde as vendas travam hoje, em ordem de prioridade.</li><li><b>Um plano de 90 dias.</b> O que fazer primeiro na sua empresa.</li></ol></div>";
  }
  function aplicacao(mostra, agora) {
    var s = $("#aplicacao"); if (!s) return; s.hidden = !mostra; if (!mostra || s.dataset.ok) return; s.dataset.ok = "1";
    // Quem veio pelo link pessoal já está em conversa com a equipe: volta para ela, sem formulário.
    if (!A && PASSE) {
      s.innerHTML = '<div class="mx-ap"><div><h2>Quer olhar esse resultado <b>com um estrategista?</b></h2><p>O número mostra onde olhar. No diagnóstico, um estrategista da Maav analisa a sua operação com você, acha a causa e mostra por onde começar.</p></div><div class="mx-f"><h3>Continue a nossa conversa</h3><p>Conte no WhatsApp o que apareceu para você. A gente segue de onde parou.</p><a class="mx-b" href="https://wa.me/555497086624" target="_blank" rel="noopener">Voltar para a conversa' + SETA + "</a></div></div>";
      return;
    }
    var c = (A && A.c) || {}, ja = A && A.aplicou, falta = !!A && !CFG.segmento && !c.segmento;
    var mql = ehMql(), topo = mql ? convite() : '<div><h2>Aplicação para o <b>diagnóstico da Maav</b></h2><p>Você já tem o resultado. No diagnóstico, um estrategista da Maav analisa a sua operação com você, acha a causa e mostra por onde começar.</p><ol><li><b>Você envia a aplicação.</b> Os dados do cadastro e o resultado da ferramenta já vão juntos.</li><li><b>A gente analisa.</b> Canais, funil e time comercial, antes da conversa.</li><li><b>Falamos com você.</b> Em até 1 dia útil, pelo WhatsApp.</li></ol></div>';
    if (ja) {
      s.innerHTML = '<div class="mx-ap">' + topo + '<div class="mx-f mx-ok"><h3 tabindex="-1">' + (mql ? "Falta só escolher o horário" : agora ? "Recebemos a sua aplicação" : "A sua aplicação já foi recebida") + "</h3><p>"
        + (agora ? (mql ? "Recebemos a sua aplicação. " : "") : "Aplicação enviada em " + new Date(ja.em).toLocaleDateString("pt-BR") + ". ")
        + (mql ? 'Escolha o dia e a hora da conversa com o especialista.</p><a class="mx-b" href="' + AGENDA + '" target="_blank" rel="noopener">Agendar meu diagnóstico' + SETA + '</a><p class="mx-n">Se preferir, espere: r' : "R") + "etornamos em até 1 dia útil, pelo WhatsApp que você informou.</p></div></div>";
      if (agora) { $("h3", s).focus({ preventScroll: true }); $(".mx-ok", s).scrollIntoView({ block: "center", behavior: suave() }); }
      return;
    }
    s.innerHTML = '<div class="mx-ap">' + topo + '<div class="mx-f"><h3>' + (mql ? "Aceite o seu convite" : "Confira e continue") + "</h3>"
      + (A ? '<div class="mx-r" data-clarity-mask="true"></div>' : "") + '<p>' + (A ? (falta ? "Faltam só duas perguntas rápidas." : "Falta só uma pergunta rápida.") + (mql ? " Em seguida, você escolhe o horário." : "") : "São poucas perguntas, uma por vez.") + '</p><button class="mx-b" type="button" data-abre>' + (mql ? "Quero meu diagnóstico" : "Continuar a aplicação") + SETA + "</button></div></div>";
    var cx = $(".mx-f", s), viuA = false, aviso = 'Ao enviar, você pede que a Maav fale com você pelo WhatsApp sobre o diagnóstico, conforme a <a href="' + POLITICA + '" target="_blank" rel="noopener">Política de Privacidade</a>.';
    var base = falta ? SEM_SEG.concat(Q.segmento) : CAD, perguntas = base.concat({ nome: "objetivo", tipo: "longo", titulo: "O que você quer *resolver primeiro*?", opcional: true, exemplo: "Escreva em uma frase", atributos: 'maxlength="500"' });
    var ap = maavFormulario({
      logo: LOGO, titulo: "Aplicação para o diagnóstico da Maav", perguntas: perguntas, aviso: aviso,
      ao: function () { if (!viuA) { viuA = true; ev("ferramenta_cta", { destino: "aplicacao" }); } },
      enviar: async function (d) {
        var n = le1(d), r = (window.ACESSO.resumo && window.ACESSO.resumo()) || {}, o = d.objetivo;
        n.textos = [aviso.replace(/<[^>]+>/g, "")]; n.contato_comercial = true;
        var p = corpo(n, { id: d.id, formulario: "diagnostico-site", objetivo: o, respostas: r.respostas || null, resultado: r.resultado || null, abordagem_sdr: r.abordagem_sdr || null,
          resumo: ["Aplicação feita no fim da ferramenta: " + CFG.nome].concat(o ? ["Quer resolver primeiro: " + o] : [], r.texto ? ["Resultado na ferramenta: " + r.texto] : []) });
        var x = await mandaDuas(p); marca(x.mql);
        if (window.maavEvento) maavEvento("lead", { formulario: "diagnostico-site", mql: !!x.mql }); ev("ferramenta_aplicacao", { event_id: d.id });
        A = Object.assign(A || { em: p.data }, { c: Object.assign({}, (A && A.c) || {}, le1(d)), aplicou: { em: p.data, mql: !!x.mql } }); poe(CH, A);
        return x;
      },
      fim: function () { return { fechar: function () { delete s.dataset.ok; aplicacao(true, true); } }; },
      falha: recusa
    });
    if (A) {
      $(".mx-r", cx).innerHTML = "<p><b>" + esc(c.nome) + "</b>, " + esc(c.empresa) + "<br>" + esc(fonar(c.whatsapp)) + (c.email ? "<br>" + esc(c.email) : "") + "<br>" + esc(c.papel) + ". Vendedores: " + esc(c.vendedores).toLowerCase() + (c.segmento ? ".<br>Segmento: " + esc(c.segmento_outro || c.segmento) : "") + ".<br>Faturamento: " + esc(c.faturamento) + '.</p><button type="button">Corrigir</button>';
      $(".mx-r button", cx).onclick = function () { ap.abrir({ ir: 1, valores: c }); };
    }
    $("[data-abre]", cx).onclick = function () { ap.abrir({ inicio: A ? (falta ? base.length : base.length + 1) : 1, valores: c }); };
  }

  window.ACESSO = {
    contato: function () { return A && A.c; },
    liberado: function () { return !!(A || PASSE); },
    aplicacao: aplicacao,
    resumo: null, // a ferramenta coloca aqui uma função que devolve { texto, respostas, resultado, abordagem_sdr }
    /** Guarda, no mesmo contato, o resultado de quem abriu o relatório. Sem tela: se falhar, tenta de novo depois. */
    resultado: function (x) { if (!A) { if (PASSE) fetch(CFG.pessoal || "/api/m", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ c: PASSE, ferramenta: CFG.slug, nome: CFG.nome, respostas: x.respostas, resultado: x.resultado }) }).catch(function () { /* sem tela: a ferramenta segue funcionando */ }); return; } var p = corpo(A.c, Object.assign({}, x, { ferramenta: CFG.slug, ferramenta_nome: CFG.nome + " (resultado)" })); manda(p).catch(function (e) { if (passageiro(e) || e.status === 429) enfileira(p); }); }
  };
  if (A || PASSE) abre(false);
  esvazia(); addEventListener("online", esvazia);
})();
