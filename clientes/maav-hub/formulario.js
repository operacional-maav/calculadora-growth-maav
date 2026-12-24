/* Padrão de formulário da Maav: tela cheia, uma pergunta por vez, progresso e setas embaixo.
   Fica em shadow DOM para o CSS de cada página não interferir.
   Uso: const f = maavFormulario({ logo, titulo, textos, perguntas, aviso, enviar, fim }); f.abrir();
   - perguntas: { nome, titulo, tipo: 'texto' | 'longo' | 'whatsapp' | 'email' | 'escolha' | 'aceite', opcoes, exemplo, atributos, ajuda, erro, opcional }
     No tipo 'aceite': aceites: [{ nome, texto (HTML), obrigatorio, erro }]. Os textos marcados vão em dados.textos_aceitos.
   - enviar(dados): só pode resolver depois que o servidor confirmar a gravação.
   - fim(retorno, dados): { titulo, texto, ir } mostra a mensagem e troca de página, ou { fechar: função } fecha e segue na mesma página.
   - falha(erro), opcional: { campo } volta à pergunta recusada; { texto, botao: { texto, acao } } explica e oferece uma saída.
   - ao(nome), opcional: chamada na primeira vez que cada pergunta aparece (medição).
   A Calculadora de Growth usa uma cópia deste arquivo (repositório calculadora-growth-maav, clientes/maav-hub): mudou aqui, copie lá. */
(function () {
  'use strict';
  const CSS = `
  :host{all:initial}
  *,*::before,*::after{box-sizing:border-box}
  [hidden]{display:none!important}
  dialog{position:fixed;inset:0;width:100%;height:var(--alto,100dvh);max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;color:#fff;
    background:#03001F;font:400 16px/1.5 Manrope,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  dialog::backdrop{background:#03001F}
  form{height:100%;display:flex;flex-direction:column;background:linear-gradient(90deg,#03001F,#050231 50%,#070046);margin:0}
  .rola{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 24px}
  .meio{max-width:752px;min-height:100%;margin:0 auto;display:flex;flex-direction:column;padding:clamp(28px,11vh,104px) 0 32px}
  .logo{display:block;width:auto;height:clamp(46px,8vh,68px);margin:0 auto clamp(32px,11vh,112px);flex:none}
  h2,h3{margin:0;font-weight:600;letter-spacing:-.015em;text-wrap:balance;outline:0}
  h2{font-size:clamp(25px,4vw,34px);line-height:1.2}
  h3,.per{font-size:clamp(20px,2.6vw,25px);line-height:1.3;font-weight:600;letter-spacing:-.015em;display:block;margin:0 0 14px;padding:0;color:#fff}
  .txt{margin:14px 0 0;color:#D3D6EA;max-width:60ch}
  fieldset{border:0;margin:0;padding:0;min-width:0}
  .cx{width:100%;height:56px;padding:0;border:0;border-bottom:1px solid #A9ABC8;border-radius:0;background:transparent;color:#fff;font:400 20px/1.4 Manrope,system-ui,sans-serif;outline:0;caret-color:#FF7900}
  textarea.cx{height:132px;padding:14px 0;resize:none;display:block}
  .cx::placeholder{color:#9294B5;opacity:1}
  .cx:focus{border-bottom-color:#FF7900;box-shadow:0 1px 0 #FF7900}
  .cx:-webkit-autofill{-webkit-text-fill-color:#fff;transition:background-color 99999s}
  .cx[aria-invalid=true]{border-bottom-color:#FF9C94;box-shadow:0 1px 0 #FF9C94}
  .op{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:50px;padding:10px 4px 10px 0;border-bottom:1px solid rgba(169,171,200,.34);cursor:pointer;font-size:17px;color:#E9EAF5;transition:color .15s,border-color .15s,padding .15s}
  .op input{position:absolute;opacity:0;width:1px;height:1px}
  .op i{flex:none;width:20px;height:20px;border-radius:50%;border:1.5px solid #A9ABC8;transition:.15s}
  .op:has(input:checked){color:#fff;font-weight:600;border-color:#FF7900}
  .op:has(input:checked) i{border:6px solid #FF7900}
  .op:has(input:focus-visible){outline:2px solid #FF7900;outline-offset:2px}
  @media(hover:hover){.op:hover{color:#fff;border-color:#FF7900;padding-left:8px}}
  .ck{display:flex;gap:14px;align-items:flex-start;padding:16px 0;border-bottom:1px solid rgba(169,171,200,.34);cursor:pointer;font-size:16px;color:#E9EAF5}
  .ck input{flex:none;width:24px;height:24px;margin:0;accent-color:#FF7900}.ck a{color:#fff}
  .ck input:focus-visible{outline:2px solid #FF7900;outline-offset:3px}
  .per small{font-size:.68em;font-weight:500;color:#B9BCD6;letter-spacing:0}
  .er button{display:block;margin-top:12px;height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.5);border-radius:10px;background:transparent;color:#fff}
  .aj{margin:12px 0 0;font-size:14px;color:#B9BCD6}
  .er{margin:10px 0 0;font-size:15px;color:#FFB1AA;min-height:23px}
  .av{margin:6px 0 0;font-size:13px;color:#B9BCD6}.av a{color:inherit}
  .barra{flex:none;display:grid;grid-template-columns:1fr minmax(120px,320px) 1fr;align-items:center;gap:20px;padding:12px 24px calc(12px + env(safe-area-inset-bottom));background:#050128;box-shadow:0 -1px 0 rgba(255,255,255,.08)}
  .pg{grid-column:2;height:10px;border:1px solid #FF7900;border-radius:9px;overflow:hidden}
  .pg i{display:block;height:100%;width:0;background:#FF7900;transition:width .3s}
  .bt{grid-column:3;display:flex;justify-content:flex-end;gap:10px}
  button{font:600 16px/1 Manrope,system-ui,sans-serif;cursor:pointer}
  .vt,.sg{display:inline-flex;align-items:center;justify-content:center;gap:10px;height:48px;border-radius:10px;border:0;white-space:nowrap}
  .vt{width:48px;background:transparent;color:#FF8A1F;border:1px solid rgba(255,121,0,.55)}
  .sg{padding:0 20px;background:#FF7900;color:#170A00}
  .sg:disabled{opacity:.65;cursor:progress}
  @media(hover:hover){.sg:hover:not(:disabled){background:#FF9130}.vt:hover{background:rgba(255,121,0,.14)}}
  button:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:3px}
  svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .x{position:absolute;top:14px;right:16px;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:10px;background:transparent;color:#D3D6EA;z-index:1}
  @media(hover:hover){.x:hover{background:rgba(255,255,255,.1);color:#fff}}
  @media(max-width:640px){
    .meio{padding-top:30px}.logo{height:46px;margin-bottom:clamp(24px,7vh,64px)}
    .barra{grid-template-columns:1fr auto;padding-left:20px;padding-right:20px;gap:18px}.pg{grid-column:1}.bt{grid-column:2}
  }
  @media(max-height:520px){.meio{padding-top:16px}.logo{height:34px;margin-bottom:18px}}
  @media(prefers-reduced-motion:no-preference){.tela.entra{animation:e .28s ease-out}@keyframes e{from{opacity:0;transform:translateY(12px)}}}
  @media(prefers-reduced-motion:reduce){*{transition:none!important}}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const fone = v => { let d = String(v || '').replace(/\D/g, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d; };
  const mascara = v => { const d = fone(v).slice(0, 11), k = d.length > 10 ? 7 : 6; return !d ? '' : d.length < 3 ? '(' + d : `(${d.slice(0, 2)}) ` + (d.length <= k ? d.slice(2) : d.slice(2, k) + '-' + d.slice(k)); };
  const TIPO = {
    texto: { at: 'type="text"', ok: v => v.length > 1, erro: 'Preencha este campo.' },
    whatsapp: { at: 'type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" placeholder="(00) 00000-0000"', ok: v => /^[1-9]\d{9,10}$/.test(fone(v)), erro: 'Digite o WhatsApp com DDD.' },
    email: { at: 'type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="160" placeholder="voce@empresa.com.br"', ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), erro: 'Digite um e-mail válido.' },
    longo: { at: 'rows="4"', ok: v => v.length > 1, erro: 'Preencha este campo.' },
    escolha: { ok: v => !!v, erro: 'Escolha uma opção.' }
  };

  /* Perguntas que se repetem nos formulários. As opções precisam ser iguais às de
     supabase/functions/lead/regras.js, que calcula o MQL e preenche os campos no CRM. */
  window.maavPerguntas = {
    nome: { nome: 'nome', tipo: 'texto', titulo: 'Qual é o seu nome?', exemplo: 'Insira o seu nome', atributos: 'autocomplete="name" autocapitalize="words" maxlength="120"', erro: 'Escreva seu nome.' },
    email: { nome: 'email', tipo: 'email', titulo: 'Qual é o seu melhor e-mail?' },
    whatsapp: { nome: 'whatsapp', tipo: 'whatsapp', titulo: 'Qual é o seu WhatsApp?' },
    papel: { nome: 'papel', tipo: 'escolha', titulo: 'Qual é o seu cargo?', opcoes: ['Sócio ou dono', 'Diretor ou gerente comercial', 'Marketing', 'Vendedor ou pré-vendas', 'Outro'] },
    empresa: { nome: 'empresa', tipo: 'texto', titulo: 'Qual é o nome da sua empresa?', exemplo: 'Nome da empresa', atributos: 'autocomplete="organization" maxlength="160"', erro: 'Escreva o nome da empresa.' },
    segmento: { nome: 'segmento', tipo: 'escolha', titulo: 'Em qual segmento a empresa atua?', opcoes: ['Consórcio', 'Imobiliário', 'Seguros / financeiro', 'Serviços B2B', 'Educação', 'Outro'] },
    vendedores: { nome: 'vendedores', tipo: 'escolha', titulo: 'Qual é o tamanho do seu time comercial?', opcoes: ['Só eu', '2 a 5', '6 a 10', '11 a 30', 'Mais de 30'] },
    faturamento: { nome: 'faturamento', tipo: 'escolha', titulo: 'Qual é o faturamento médio mensal da empresa?', opcoes: ['Até R$ 20 mil', 'R$ 20 mil a R$ 30 mil', 'R$ 30 mil a R$ 40 mil', 'R$ 40 mil a R$ 70 mil', 'R$ 70 mil a R$ 100 mil', 'R$ 100 mil a R$ 250 mil', 'R$ 250 mil a R$ 500 mil', 'Acima de R$ 500 mil'] }
  };

  window.maavFormulario = function (cfg) {
    const P = cfg.perguntas, FIM = P.length + 1, host = document.createElement('div'), raiz = host.attachShadow({ mode: 'open' });
    const id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
    const T = p => TIPO[p.tipo] || {};
    const campo = (p, i) => {
      const fimTela = `${p.ajuda ? `<p class="aj" id="a${i}">${esc(p.ajuda)}</p>` : ''}<p class="er" id="e${i}" role="alert"></p>${i === P.length && cfg.aviso ? `<p class="av">${cfg.aviso}</p>` : ''}`;
      const desc = `aria-describedby="${p.ajuda ? `a${i} ` : ''}e${i}"`;
      const tit = esc(p.titulo) + (p.opcional ? ' <small>(opcional)</small>' : ''), at = `class="cx" id="c${i}" name="${p.nome}" data-clarity-mask="true" ${desc} ${T(p).at} ${p.exemplo ? `placeholder="${esc(p.exemplo)}"` : ''} ${p.atributos || ''}`;
      return `<div class="tela" data-i="${i}" hidden>` + (p.tipo === 'aceite'
        ? `<fieldset ${desc}><legend class="per">${tit}</legend>${p.aceites.map(a => `<label class="ck"><input type="checkbox" name="${a.nome}"><span>${a.texto}</span></label>`).join('')}</fieldset>`
        : p.tipo === 'escolha'
        ? `<fieldset ${desc}><legend class="per">${tit}</legend>${p.opcoes.map(o => `<label class="op"><span>${esc(o)}</span><input type="radio" name="${p.nome}" value="${esc(o)}"><i></i></label>`).join('')}</fieldset>`
        : `<label class="per" for="c${i}">${tit}</label>${p.tipo === 'longo' ? `<textarea ${at}></textarea>` : `<input ${at} enterkeyhint="next">`}`) + fimTela + '</div>';
    };
    raiz.innerHTML = `<style>${CSS}</style><dialog aria-label="${esc(cfg.titulo)}"><button class="x" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><form novalidate>
      <div class="rola"><div class="meio"><img class="logo" src="${esc(cfg.logo.src)}" alt="${esc(cfg.logo.alt)}">
        <div class="tela" data-i="0"><h2 tabindex="-1">${esc(cfg.titulo)}</h2>${(cfg.textos || []).map(t => `<p class="txt">${esc(t)}</p>`).join('')}</div>
        ${P.map((p, i) => campo(p, i + 1)).join('')}
        <div class="tela" data-i="${FIM}" role="status" hidden></div></div></div>
      <div class="barra"><div class="pg" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="${P.length}"><i></i></div>
        <div class="bt"><button class="vt" type="button" aria-label="Voltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><button class="sg" type="submit"></button></div></div></form></dialog>`;
    document.body.append(host);
    const $ = s => raiz.querySelector(s), dlg = $('dialog'), form = $('form'), seguir = $('.sg'), voltar = $('.vt'), rola = $('.rola');
    let n = 0, ocupado = false, noHistorico = false, rolagem = '', avanco = 0; const vistas = {};
    const tela = i => raiz.querySelector(`.tela[data-i="${i}"]`);
    const valor = p => { const c = form.elements[p.nome]; return (c && c.value || '').trim(); };
    const erro = (i, t) => { tela(i).querySelector('.er').textContent = t; const c = tela(i).querySelector('.cx'); if (c) c.setAttribute('aria-invalid', String(!!t)); };
    const confere = i => { const p = P[i - 1]; let t = '';
      if (p.tipo === 'aceite') { const a = p.aceites.find(a => a.obrigatorio && !form.elements[a.nome].checked); t = a ? a.erro : ''; }
      else { const v = valor(p); if (v ? !T(p).ok(v) : !p.opcional) t = p.erro || T(p).erro; }
      erro(i, t); return !t; };
    const foca = () => { const t = tela(n), c = t.querySelector('.cx, input:checked') || t.querySelector('input, [tabindex]'); if (c) c.focus({ preventScroll: true }); };
    function vai(i) {
      clearTimeout(avanco); n = i;
      raiz.querySelectorAll('.tela').forEach(t => { const s = +t.dataset.i === i; t.hidden = !s; t.classList.toggle('entra', s); });
      const fim = i === FIM, feito = fim ? P.length : i;
      $('.pg i').style.width = Math.max(4, feito / P.length * 100) + '%'; $('.pg').setAttribute('aria-valuenow', feito);
      voltar.hidden = i === 0 || fim || (i === 1 && !cfg.textos); seguir.hidden = fim;
      seguir.innerHTML = (i === 0 ? 'Começar' : i === P.length ? cfg.botao || 'Enviar' : 'Continuar') + SETA;
      rola.scrollTop = 0; foca();
      if (i && !fim && !vistas[i]) { vistas[i] = 1; if (cfg.ao) cfg.ao(P[i - 1].nome || P[i - 1].tipo); }
    }
    async function envia() {
      const ruim = P.findIndex((p, i) => !confere(i + 1)); if (ruim >= 0) { vai(ruim + 1); return; }
      ocupado = true; seguir.disabled = voltar.disabled = true; seguir.textContent = 'Enviando'; form.setAttribute('aria-busy', 'true');
      try {
        const d = { id }; P.forEach(p => {
          if (p.tipo !== 'aceite') { d[p.nome] = valor(p); return; }
          const marcados = p.aceites.map(a => form.elements[a.nome]).filter(c => c.checked);
          p.aceites.forEach(a => { d[a.nome] = form.elements[a.nome].checked; }); d.textos_aceitos = marcados.map(c => c.nextElementSibling.textContent.trim());
        });
        const f = cfg.fim(await cfg.enviar(d), d);
        if (f.fechar) { sair(f.fechar); return; }
        tela(FIM).innerHTML = `<h2 tabindex="-1">${esc(f.titulo)}</h2><p class="txt">${esc(f.texto)}</p>`;
        vai(FIM);
        // A pausa dá tempo de a medição sair antes da troca de página.
        if (f.ir) setTimeout(() => location.assign(f.ir), 700);
      } catch (e) {
        const x = (cfg.falha && cfg.falha(e)) || {}, k = x.campo ? P.findIndex(p => p.nome === x.campo) + 1 : 0;
        vai(k || P.length); erro(n, k ? P[n - 1].erro || T(P[n - 1]).erro : x.texto || 'Não foi possível enviar agora. Suas respostas continuam aqui: tente de novo em instantes.');
        if (!k && x.botao) { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.botao.texto; b.onclick = () => sair(x.botao.acao); tela(n).querySelector('.er').append(b); }
      } finally { ocupado = false; seguir.disabled = voltar.disabled = false; if (n === P.length) seguir.innerHTML = (cfg.botao || 'Enviar') + SETA; form.removeAttribute('aria-busy'); }
    }
    const adiante = () => { if (ocupado || n === FIM) return; if (n && !confere(n)) { foca(); return; } if (n === P.length) envia(); else vai(n + 1); };
    form.addEventListener('submit', e => { e.preventDefault(); adiante(); });
    voltar.onclick = () => { if (!ocupado && n) vai(n - 1); };
    form.addEventListener('input', e => {
      const t = e.target; if (t.type === 'tel' && t.selectionStart === t.value.length) t.value = mascara(t.value);
      if (t.getAttribute('aria-invalid') === 'true') confere(n);
      if (t.type === 'radio' || t.type === 'checkbox') erro(n, '');
    });
    // Toque ou clique na opção já avança. Pelo teclado, as setas só escolhem e o Enter avança.
    form.addEventListener('click', e => {
      if (!(e.target.type === 'radio')) return;
      if (e.detail === 0 && !toque) return; toque = false;
      if (n < P.length) { clearTimeout(avanco); avanco = setTimeout(adiante, 220); }
    });
    let toque = false;
    form.addEventListener('pointerdown', e => { toque = !!e.target.closest('.op'); });
    form.addEventListener('keydown', e => { toque = false; if (e.key === 'Enter' && e.target.type === 'radio') { e.preventDefault(); adiante(); } });

    // No celular, a altura acompanha o teclado: as setas ficam sempre à vista.
    const vv = window.visualViewport, mede = () => { dlg.style.setProperty('--alto', vv.height + 'px'); dlg.style.top = Math.max(0, Math.min(vv.offsetTop, innerHeight - vv.height)) + 'px'; };
    function abrir(o) {
      if (dlg.open) return; o = o || {};
      if (o.valores) P.forEach(p => { if (o.valores[p.nome] && !valor(p)) form.elements[p.nome].value = p.tipo === 'whatsapp' ? mascara(o.valores[p.nome]) : o.valores[p.nome]; });
      rolagem = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
      if (vv) { mede(); vv.addEventListener('resize', mede); vv.addEventListener('scroll', mede); }
      if (o.historico !== false) { history.pushState({ maavFormulario: 1 }, '', o.hash || location.href); noHistorico = true; }
      dlg.showModal(); vai(o.ir || (o.inicio != null && n === 0 ? o.inicio : n));
    }
    function fecha() {
      if (!dlg.open) return; clearTimeout(avanco); dlg.close(); document.documentElement.style.overflow = rolagem;
      if (vv) { vv.removeEventListener('resize', mede); vv.removeEventListener('scroll', mede); }
    }
    // "depois" roda só quando o histórico já voltou, para a página não pular de posição.
    function sair(depois) {
      if (ocupado && !depois) return; fecha();
      if (noHistorico) { if (depois) addEventListener('popstate', () => setTimeout(depois, 30), { once: true }); noHistorico = false; history.back(); }
      else if (depois) depois();
    }
    $('.x').onclick = () => sair(); dlg.addEventListener('cancel', e => { e.preventDefault(); sair(); });
    addEventListener('popstate', () => { noHistorico = false; fecha(); }); // o "voltar" do celular fecha o formulário
    return { abrir, fechar: () => sair() };
  };
})();
