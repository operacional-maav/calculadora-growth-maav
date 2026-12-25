/* Padrão de formulário da Maav: tela cheia, uma pergunta por vez, progresso e setas embaixo.
   Fica em shadow DOM para o CSS de cada página não interferir.
   Visual igual ao da primeira dobra do site (barra branca e painel azul-marinho). Trechos entre *asteriscos* nos títulos saem em negrito.
   Uso: const f = maavFormulario({ logo, etiqueta, titulo, textos, perguntas, aviso, enviar, fim }); f.abrir();
   - perguntas: { nome, titulo, tipo: 'texto' | 'longo' | 'whatsapp' | 'email' | 'escolha' | 'aceite', opcoes, exemplo, atributos, ajuda, erro, opcional }
     No tipo 'escolha', outro: { nome, rotulo, erro } abre um campo de texto quando a pessoa escolhe a última opção ("Outro") e grava em dados[outro.nome].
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
  dialog{position:fixed;inset:0;width:100%;height:var(--alto,100dvh);max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;color:#F8FAFC;
    background:#fff;font:400 16px/1.5 Manrope,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  dialog::backdrop{background:#fff}
  form{height:100%;display:flex;flex-direction:column;margin:0;padding:0 24px 24px}
  .topo{flex:none;height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
  .logo{display:block;width:auto;height:40px}
  .x{width:44px;height:44px;margin-right:-10px;display:grid;place-items:center;border:0;border-radius:10px;background:transparent;color:#0B1426}
  .painel{position:relative;isolation:isolate;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;border-radius:28px;
    background:radial-gradient(46% 74% at 86% 78%,rgba(255,121,0,.26),transparent 64%),radial-gradient(50% 60% at 100% 0%,rgba(74,110,200,.30),transparent 60%),linear-gradient(120deg,#060D1F 0%,#0B1A3A 55%,#13264D 100%)}
  .painel::before{content:"";position:absolute;inset:0;z-index:-1;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(80% 90% at 70% 60%,#000 20%,transparent 80%);mask-image:radial-gradient(80% 90% at 70% 60%,#000 20%,transparent 80%)}
  .fundo{position:absolute;inset:0;z-index:-1;overflow:hidden;border-radius:inherit}
  .roda{position:absolute;right:-150px;top:50%;width:min(620px,92vh);height:auto;aspect-ratio:1;margin-top:calc(min(620px,92vh)/-2);fill:none;stroke:#FF8A1F;stroke-width:.7;opacity:.62;transition:transform .7s cubic-bezier(.2,.7,.2,1)}
  .rola{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 clamp(24px,6vw,88px)}
  .meio{max-width:680px;min-height:100%;display:flex;flex-direction:column;padding:clamp(24px,9vh,84px) 0 28px}
  .et{margin:0 0 16px;display:flex;align-items:center;gap:9px;color:#FF963D;font-size:14px;font-weight:600;line-height:1.4}
  .et svg{width:15px;height:15px;stroke:none;fill:currentColor}
  h2,.per{margin:0;padding:0;display:block;color:#F8FAFC;font-weight:300;letter-spacing:-.03em;text-wrap:balance;outline:0}
  h2 b,.per b{font-weight:800}
  h2{font-size:clamp(32px,4.4vw,54px);line-height:1.08}
  .per{font-size:clamp(26px,3.2vw,40px);line-height:1.14;margin-bottom:clamp(16px,3.4vh,30px)}
  .txt{margin:20px 0 0;color:#D2D9E5;font-size:17px;line-height:1.6;max-width:54ch}
  fieldset{border:0;margin:0;padding:0;min-width:0}
  .cx{width:100%;height:60px;padding:0;border:0;border-bottom:1px solid #7F8DA8;border-radius:0;background:transparent;color:#F8FAFC;font:500 22px/1.4 Manrope,system-ui,sans-serif;outline:0;caret-color:#FF7900;transition:border-color .18s,box-shadow .18s}
  textarea.cx{height:132px;padding:14px 0;resize:none;display:block}
  .cx::placeholder{color:#93A0B6;font-weight:400;opacity:1}
  .cx:focus{border-bottom-color:#FF7900;box-shadow:0 1px 0 #FF7900}
  .cx:-webkit-autofill{-webkit-text-fill-color:#F8FAFC;transition:background-color 99999s}
  .cx[aria-invalid=true]{border-bottom-color:#FF9C94;box-shadow:0 1px 0 #FF9C94}
  .ops{display:grid;gap:10px}
  .op{position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:54px;padding:10px 18px;border:1px solid #2F4060;border-radius:12px;background:rgba(13,25,48,.72);cursor:pointer;font-size:16.5px;font-weight:500;line-height:1.3;color:#E3E8F1;transition:background .18s,border-color .18s,color .18s}
  .op input{position:absolute;opacity:0;width:1px;height:1px}
  .op i{flex:none;width:20px;height:20px;border-radius:50%;border:1.5px solid #7F8DA8;transition:.15s}
  .op:has(input:checked){color:#fff;font-weight:700;border-color:#FF7900;background:rgba(255,121,0,.14)}
  .op:has(input:checked) i{border:6px solid #FF7900}
  .op:has(input:focus-visible){outline:2px solid #FF7900;outline-offset:2px}
  @media(hover:hover){.op:hover{color:#fff;border-color:#FF963D;background:#12224A}.op:has(input:checked):hover{background:rgba(255,121,0,.2)}}
  @media(min-width:641px){.ops.duas{grid-auto-flow:column;grid-template-rows:repeat(var(--l),auto);grid-template-columns:1fr 1fr}}
  .ou{display:block;margin-top:18px}.ou span{display:block;font-size:15px;font-weight:600;color:#D2D9E5}
  .ck{display:flex;gap:14px;align-items:flex-start;padding:16px 18px;margin-top:10px;border:1px solid #2F4060;border-radius:12px;background:rgba(13,25,48,.72);cursor:pointer;font-size:16px;color:#E3E8F1}
  .ck input{flex:none;width:24px;height:24px;margin:0;accent-color:#FF7900}.ck a{color:#fff}
  .ck:has(input:checked){border-color:#FF7900}
  .ck input:focus-visible{outline:2px solid #FF7900;outline-offset:3px}
  .per small{font-size:16px;font-weight:500;color:#AAB6CA;letter-spacing:0}
  .er button{display:block;margin-top:12px;height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.5);border-radius:10px;background:transparent;color:#fff}
  .aj{margin:12px 0 0;font-size:14px;color:#AAB6CA}
  .er{margin:12px 0 0;font-size:15px;color:#FFB1AA;min-height:23px}
  .av{margin:6px 0 0;font-size:13px;color:#AAB6CA}.av a{color:inherit}
  .barra{flex:none;display:grid;grid-template-columns:minmax(120px,320px) auto;align-items:center;justify-content:space-between;gap:20px;margin:0 clamp(24px,6vw,88px);padding:18px 0;border-top:1px solid rgba(170,182,202,.18)}
  .pg{height:6px;border-radius:9px;overflow:hidden;background:rgba(170,182,202,.24)}
  .pg i{display:block;height:100%;width:0;border-radius:9px;background:#FF7900;transition:width .4s cubic-bezier(.2,.7,.2,1)}
  .bt{display:flex;justify-content:flex-end;gap:10px}
  button{font:700 15.5px/1 Manrope,system-ui,sans-serif;cursor:pointer}
  .vt,.sg{display:inline-flex;align-items:center;justify-content:center;gap:14px;height:52px;border-radius:10px;border:0;white-space:nowrap;transition:background .18s,box-shadow .18s,transform .18s,border-color .18s}
  .vt{width:52px;background:transparent;color:#F8FAFC;border:1px solid #3A4B6B}
  .sg{padding:0 12px 0 22px;background:#FF7900;color:#170A00}
  .sg svg{width:28px;height:28px;padding:7px;border-radius:50%;background:#0B1A3A;color:#fff}
  .sg:disabled{opacity:.65;padding-right:22px;cursor:progress}
  @media(hover:hover){.sg:hover:not(:disabled){background:#FF8A1F;box-shadow:0 10px 22px -12px rgba(255,121,0,.8);transform:translateY(-1px)}.vt:hover{border-color:#FF963D}.x:hover{background:#F5F7FA}}
  button:focus-visible,a:focus-visible{outline:2px solid #FF7900;outline-offset:3px}
  svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  @media(max-width:1000px){.roda{opacity:.3}}
  @media(max-width:640px){
    form{padding:0 10px max(10px,env(safe-area-inset-bottom))}
    .topo{height:60px;padding:0 10px}.logo{height:34px}.painel{border-radius:24px}
    .rola{padding:0 20px}.meio{padding:26px 0 18px}.et{margin-bottom:12px}
    .roda{width:280px;top:-90px;right:-150px;margin:0;opacity:.26}
    .ops{gap:8px}.op{min-height:48px;padding:8px 14px;font-size:16px}
    .barra{grid-template-columns:1fr auto;margin:0 20px;padding:12px 0;gap:18px}.vt,.sg{height:48px}.vt{width:48px}
  }
  @media(max-height:520px){.topo{height:46px}.logo{height:28px}.meio{padding-top:16px}.barra{padding:8px 0}}
  @media(prefers-reduced-motion:no-preference){.tela.entra{animation:e .32s cubic-bezier(.2,.7,.2,1)}@keyframes e{from{opacity:0;transform:translateY(12px)}}}
  @media(prefers-reduced-motion:reduce){*{transition:none!important}}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  // *trecho* no título sai em negrito, como nos títulos do site.
  const forte = s => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>');
  const RODA = '<svg class="roda" viewBox="-125 -125 250 250" aria-hidden="true"><path d="M75.5 -19.4 L76.8 -13.7 L99.6 -9.4 L99.6 9.4 L76.8 13.7 L72.5 28.7 L72.5 28.7 L70.2 34.1 L86.1 50.9 L75.0 66.1 L54.1 56.2 L41.8 65.9 L41.8 65.9 L36.7 68.8 L39.7 91.8 L21.8 97.6 L10.7 77.3 L-4.9 77.8 L-4.9 77.8 L-10.7 77.3 L-21.8 97.6 L-39.7 91.8 L-36.7 68.8 L-49.7 60.1 L-49.7 60.1 L-54.1 56.2 L-75.0 66.1 L-86.1 50.9 L-70.2 34.1 L-75.5 19.4 L-75.5 19.4 L-76.8 13.7 L-99.6 9.4 L-99.6 -9.4 L-76.8 -13.7 L-72.5 -28.7 L-72.5 -28.7 L-70.2 -34.1 L-86.1 -50.9 L-75.0 -66.1 L-54.1 -56.2 L-41.8 -65.9 L-41.8 -65.9 L-36.7 -68.8 L-39.7 -91.8 L-21.8 -97.6 L-10.7 -77.3 L4.9 -77.8 L4.9 -77.8 L10.7 -77.3 L21.8 -97.6 L39.7 -91.8 L36.7 -68.8 L49.7 -60.1 L49.7 -60.1 L54.1 -56.2 L75.0 -66.1 L86.1 -50.9 L70.2 -34.1 L75.5 -19.4Z" stroke-width="1"/><circle r="50"/><circle r="38" stroke-dasharray="2 3" opacity=".7"/><circle r="112" stroke-dasharray="1 4" opacity=".6"/><path d="M62.0 0.0L70.0 0.0M61.8 5.4L65.7 5.8M61.1 10.8L65.0 11.5M59.9 16.0L63.8 17.1M58.3 21.2L62.0 22.6M56.2 26.2L59.8 27.9M53.7 31.0L60.6 35.0M50.8 35.6L54.1 37.9M47.5 39.9L50.6 42.4M43.8 43.8L46.7 46.7M39.9 47.5L42.4 50.6M35.6 50.8L37.9 54.1M31.0 53.7L35.0 60.6M26.2 56.2L27.9 59.8M21.2 58.3L22.6 62.0M16.0 59.9L17.1 63.8M10.8 61.1L11.5 65.0M5.4 61.8L5.8 65.7M0.0 62.0L0.0 70.0M-5.4 61.8L-5.8 65.7M-10.8 61.1L-11.5 65.0M-16.0 59.9L-17.1 63.8M-21.2 58.3L-22.6 62.0M-26.2 56.2L-27.9 59.8M-31.0 53.7L-35.0 60.6M-35.6 50.8L-37.9 54.1M-39.9 47.5L-42.4 50.6M-43.8 43.8L-46.7 46.7M-47.5 39.9L-50.6 42.4M-50.8 35.6L-54.1 37.9M-53.7 31.0L-60.6 35.0M-56.2 26.2L-59.8 27.9M-58.3 21.2L-62.0 22.6M-59.9 16.0L-63.8 17.1M-61.1 10.8L-65.0 11.5M-61.8 5.4L-65.7 5.8M-62.0 0.0L-70.0 0.0M-61.8 -5.4L-65.7 -5.8M-61.1 -10.8L-65.0 -11.5M-59.9 -16.0L-63.8 -17.1M-58.3 -21.2L-62.0 -22.6M-56.2 -26.2L-59.8 -27.9M-53.7 -31.0L-60.6 -35.0M-50.8 -35.6L-54.1 -37.9M-47.5 -39.9L-50.6 -42.4M-43.8 -43.8L-46.7 -46.7M-39.9 -47.5L-42.4 -50.6M-35.6 -50.8L-37.9 -54.1M-31.0 -53.7L-35.0 -60.6M-26.2 -56.2L-27.9 -59.8M-21.2 -58.3L-22.6 -62.0M-16.0 -59.9L-17.1 -63.8M-10.8 -61.1L-11.5 -65.0M-5.4 -61.8L-5.8 -65.7M-0.0 -62.0L-0.0 -70.0M5.4 -61.8L5.8 -65.7M10.8 -61.1L11.5 -65.0M16.0 -59.9L17.1 -63.8M21.2 -58.3L22.6 -62.0M26.2 -56.2L27.9 -59.8M31.0 -53.7L35.0 -60.6M35.6 -50.8L37.9 -54.1M39.9 -47.5L42.4 -50.6M43.8 -43.8L46.7 -46.7M47.5 -39.9L50.6 -42.4M50.8 -35.6L54.1 -37.9M53.7 -31.0L60.6 -35.0M56.2 -26.2L59.8 -27.9M58.3 -21.2L62.0 -22.6M59.9 -16.0L63.8 -17.1M61.1 -10.8L65.0 -11.5M61.8 -5.4L65.7 -5.8" stroke-width=".45" opacity=".75"/><circle cx="57.0" cy="0.0" r="1.6"/><circle cx="28.5" cy="49.4" r="1.6"/><circle cx="-28.5" cy="49.4" r="1.6"/><circle cx="-57.0" cy="0.0" r="1.6"/><circle cx="-28.5" cy="-49.4" r="1.6"/><circle cx="28.5" cy="-49.4" r="1.6"/><path d="M-122 0H-104M104 0H122M0 -122V-104M0 104V122" opacity=".8"/></svg>';
  const DENTE = '<svg viewBox="-110 -110 220 220" aria-hidden="true"><path fill-rule="evenodd" d="M75.5 -19.4 L76.8 -13.7 L99.6 -9.4 L99.6 9.4 L76.8 13.7 L72.5 28.7 L72.5 28.7 L70.2 34.1 L86.1 50.9 L75.0 66.1 L54.1 56.2 L41.8 65.9 L41.8 65.9 L36.7 68.8 L39.7 91.8 L21.8 97.6 L10.7 77.3 L-4.9 77.8 L-4.9 77.8 L-10.7 77.3 L-21.8 97.6 L-39.7 91.8 L-36.7 68.8 L-49.7 60.1 L-49.7 60.1 L-54.1 56.2 L-75.0 66.1 L-86.1 50.9 L-70.2 34.1 L-75.5 19.4 L-75.5 19.4 L-76.8 13.7 L-99.6 9.4 L-99.6 -9.4 L-76.8 -13.7 L-72.5 -28.7 L-72.5 -28.7 L-70.2 -34.1 L-86.1 -50.9 L-75.0 -66.1 L-54.1 -56.2 L-41.8 -65.9 L-41.8 -65.9 L-36.7 -68.8 L-39.7 -91.8 L-21.8 -97.6 L-10.7 -77.3 L4.9 -77.8 L4.9 -77.8 L10.7 -77.3 L21.8 -97.6 L39.7 -91.8 L36.7 -68.8 L49.7 -60.1 L49.7 -60.1 L54.1 -56.2 L75.0 -66.1 L86.1 -50.9 L70.2 -34.1 L75.5 -19.4Z M50 0A50 50 0 1 0 -50 0A50 50 0 1 0 50 0Z"/></svg>';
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
    nome: { nome: 'nome', tipo: 'texto', titulo: 'Qual é o seu *nome*?', exemplo: 'Insira o seu nome', atributos: 'autocomplete="name" autocapitalize="words" maxlength="120"', erro: 'Escreva seu nome.' },
    email: { nome: 'email', tipo: 'email', titulo: 'Qual é o seu *melhor e-mail*?' },
    whatsapp: { nome: 'whatsapp', tipo: 'whatsapp', titulo: 'Qual é o seu *WhatsApp*?' },
    papel: { nome: 'papel', tipo: 'escolha', titulo: 'Qual é o seu *cargo*?', opcoes: ['Sócio ou dono', 'Diretor ou gerente comercial', 'Marketing', 'Vendedor ou pré-vendas', 'Outro'] },
    empresa: { nome: 'empresa', tipo: 'texto', titulo: 'Qual é o *nome da sua empresa*?', exemplo: 'Nome da empresa', atributos: 'autocomplete="organization" maxlength="160"', erro: 'Escreva o nome da empresa.' },
    segmento: { nome: 'segmento', tipo: 'escolha', titulo: 'Em qual *segmento* a empresa atua?', opcoes: ['Consórcio', 'Clínica ou saúde', 'Imobiliário', 'Seguros / financeiro', 'Serviços B2B', 'Tecnologia', 'Educação', 'Outro'],
      outro: { nome: 'segmento_outro', rotulo: 'Qual é o segmento?', erro: 'Escreva o segmento da empresa.' } },
    vendedores: { nome: 'vendedores', tipo: 'escolha', titulo: 'Qual é o tamanho do seu *time comercial*?', opcoes: ['Só eu', '2 a 5', '6 a 10', '11 a 30', 'Mais de 30'] },
    faturamento: { nome: 'faturamento', tipo: 'escolha', titulo: 'Qual é o *faturamento médio mensal* da empresa?', opcoes: ['Até R$ 20 mil', 'R$ 20 mil a R$ 30 mil', 'R$ 30 mil a R$ 40 mil', 'R$ 40 mil a R$ 70 mil', 'R$ 70 mil a R$ 100 mil', 'R$ 100 mil a R$ 250 mil', 'R$ 250 mil a R$ 500 mil', 'Acima de R$ 500 mil'] }
  };

  window.maavFormulario = function (cfg) {
    const P = cfg.perguntas, FIM = P.length + 1, host = document.createElement('div'), raiz = host.attachShadow({ mode: 'open' });
    const id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
    const T = p => TIPO[p.tipo] || {};
    const campo = (p, i) => {
      const fimTela = `${p.ajuda ? `<p class="aj" id="a${i}">${esc(p.ajuda)}</p>` : ''}<p class="er" id="e${i}" role="alert"></p>${i === P.length && cfg.aviso ? `<p class="av">${cfg.aviso}</p>` : ''}`;
      const desc = `aria-describedby="${p.ajuda ? `a${i} ` : ''}e${i}"`;
      const tit = forte(p.titulo) + (p.opcional ? ' <small>(opcional)</small>' : ''), at = `class="cx" id="c${i}" name="${p.nome}" data-clarity-mask="true" ${desc} ${T(p).at} ${p.exemplo ? `placeholder="${esc(p.exemplo)}"` : ''} ${p.atributos || ''}`;
      return `<div class="tela" data-i="${i}" hidden>` + (p.tipo === 'aceite'
        ? `<fieldset ${desc}><legend class="per">${tit}</legend>${p.aceites.map(a => `<label class="ck"><input type="checkbox" name="${a.nome}"><span>${a.texto}</span></label>`).join('')}</fieldset>`
        : p.tipo === 'escolha'
        ? `<fieldset ${desc}><legend class="per">${tit}</legend><div class="ops${p.opcoes.length > 5 ? ' duas' : ''}" style="--l:${Math.ceil(p.opcoes.length / 2)}">${p.opcoes.map(o => `<label class="op"><span>${esc(o)}</span><input type="radio" name="${p.nome}" value="${esc(o)}"><i></i></label>`).join('')}</div>${p.outro ? `<label class="ou" hidden><span>${esc(p.outro.rotulo)}</span><input class="cx" name="${p.outro.nome}" type="text" maxlength="60" autocomplete="off" enterkeyhint="next" data-clarity-mask="true" aria-describedby="e${i}"></label>` : ''}</fieldset>`
        : `<label class="per" for="c${i}">${tit}</label>${p.tipo === 'longo' ? `<textarea ${at}></textarea>` : `<input ${at} enterkeyhint="next">`}`) + fimTela + '</div>';
    };
    raiz.innerHTML = `<style>${CSS}</style><dialog aria-label="${esc(cfg.titulo.replace(/\*/g, ''))}"><form novalidate>
      <div class="topo"><img class="logo" src="${esc(cfg.logo.src)}" alt="${esc(cfg.logo.alt)}"><button class="x" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="painel"><div class="fundo">${RODA}</div><div class="rola"><div class="meio"><p class="et">${DENTE}<span></span></p>
        <div class="tela" data-i="0"><h2 tabindex="-1">${forte(cfg.titulo)}</h2>${(cfg.textos || []).map(t => `<p class="txt">${esc(t)}</p>`).join('')}</div>
        ${P.map((p, i) => campo(p, i + 1)).join('')}
        <div class="tela" data-i="${FIM}" role="status" hidden></div></div></div>
      <div class="barra"><div class="pg" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="${P.length}"><i></i></div>
        <div class="bt"><button class="vt" type="button" aria-label="Voltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><button class="sg" type="submit"></button></div></div></div></form></dialog>`;
    document.body.append(host);
    const $ = s => raiz.querySelector(s), dlg = $('dialog'), form = $('form'), seguir = $('.sg'), voltar = $('.vt'), rola = $('.rola');
    let n = 0, ocupado = false, noHistorico = false, rolagem = '', avanco = 0; const vistas = {};
    const tela = i => raiz.querySelector(`.tela[data-i="${i}"]`);
    const valor = p => { const c = form.elements[p.nome]; return (c && c.value || '').trim(); };
    const erro = (i, t) => { tela(i).querySelector('.er').textContent = t; const c = tela(i).querySelector('.cx'); if (c) c.setAttribute('aria-invalid', String(!!t)); };
    // A última opção de uma pergunta com "outro" pede o texto.
    const pedeTexto = p => !!p.outro && valor(p) === p.opcoes[p.opcoes.length - 1];
    const mostraOutro = i => { const p = P[i - 1]; if (p && p.outro) tela(i).querySelector('.ou').hidden = !pedeTexto(p); };
    const confere = i => { const p = P[i - 1]; let t = '';
      if (p.tipo === 'aceite') { const a = p.aceites.find(a => a.obrigatorio && !form.elements[a.nome].checked); t = a ? a.erro : ''; }
      else { const v = valor(p); if (v ? !T(p).ok(v) : !p.opcional) t = p.erro || T(p).erro; else if (pedeTexto(p) && valor(p.outro).length < 2) t = p.outro.erro; }
      erro(i, t); return !t; };
    const foca = () => { const t = tela(n), c = t.querySelector('.ou:not([hidden]) .cx') || t.querySelector(':not(.ou) > .cx, input:checked') || t.querySelector('input, [tabindex]'); if (c) c.focus({ preventScroll: true }); };
    // No celular o campo do "Outro" fica abaixo da lista: rola até ele.
    const focaOutro = () => { if (!n || !P[n - 1].outro || !pedeTexto(P[n - 1])) return; foca(); const b = () => { rola.scrollTop = rola.scrollHeight; }; b(); setTimeout(b, 350); };
    function vai(i) {
      clearTimeout(avanco); n = i;
      raiz.querySelectorAll('.tela').forEach(t => { const s = +t.dataset.i === i; t.hidden = !s; t.classList.toggle('entra', s); });
      mostraOutro(i);
      const fim = i === FIM, feito = fim ? P.length : i;
      $('.pg i').style.width = Math.max(4, feito / P.length * 100) + '%'; $('.pg').setAttribute('aria-valuenow', feito);
      $('.et span').textContent = i === 0 ? cfg.etiqueta || '' : `Pergunta ${i} de ${P.length}`; $('.et').hidden = fim || (i === 0 && !cfg.etiqueta);
      $('.roda').style.transform = `rotate(${i * 36}deg)`; // um dente da engrenagem por pergunta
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
          if (p.tipo !== 'aceite') { d[p.nome] = valor(p); if (pedeTexto(p)) d[p.outro.nome] = valor(p.outro); return; }
          const marcados = p.aceites.map(a => form.elements[a.nome]).filter(c => c.checked);
          p.aceites.forEach(a => { d[a.nome] = form.elements[a.nome].checked; }); d.textos_aceitos = marcados.map(c => c.nextElementSibling.textContent.trim());
        });
        const f = cfg.fim(await cfg.enviar(d), d);
        if (f.fechar) { sair(f.fechar); return; }
        tela(FIM).innerHTML = `<h2 tabindex="-1">${forte(f.titulo)}</h2><p class="txt">${esc(f.texto)}</p>`;
        vai(FIM);
        // A pausa dá tempo de a medição sair antes da troca de página.
        if (f.ir) setTimeout(() => location.assign(f.ir), 700);
      } catch (e) {
        const x = (cfg.falha && cfg.falha(e)) || {}, k = x.campo ? P.findIndex(p => p.nome === x.campo) + 1 : 0;
        vai(k || P.length); erro(n, k ? P[n - 1].erro || T(P[n - 1]).erro : x.texto || 'Não foi possível enviar agora. Suas respostas continuam aqui: tente de novo em instantes.');
        if (!k && x.botao) { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.botao.texto; b.onclick = () => sair(x.botao.acao); tela(n).querySelector('.er').append(b); }
      } finally { ocupado = false; seguir.disabled = voltar.disabled = false; if (n === P.length) seguir.innerHTML = (cfg.botao || 'Enviar') + SETA; form.removeAttribute('aria-busy'); }
    }
    const adiante = () => { if (ocupado || n === FIM) return; if (n && !confere(n)) { foca(); focaOutro(); return; } if (n === P.length) envia(); else vai(n + 1); };
    form.addEventListener('submit', e => { e.preventDefault(); adiante(); });
    voltar.onclick = () => { if (!ocupado && n) vai(n - 1); };
    form.addEventListener('input', e => {
      const t = e.target; if (t.type === 'tel' && t.selectionStart === t.value.length) t.value = mascara(t.value);
      if (t.getAttribute('aria-invalid') === 'true') confere(n);
      if (t.type === 'radio' || t.type === 'checkbox') { erro(n, ''); mostraOutro(n); }
    });
    // Toque ou clique na opção já avança. Pelo teclado, as setas só escolhem e o Enter avança.
    form.addEventListener('click', e => {
      if (!(e.target.type === 'radio')) return;
      if (e.detail === 0 && !toque) return; toque = false;
      if (pedeTexto(P[n - 1])) { clearTimeout(avanco); mostraOutro(n); focaOutro(); return; }
      if (n < P.length) { clearTimeout(avanco); avanco = setTimeout(adiante, 220); }
    });
    let toque = false;
    form.addEventListener('pointerdown', e => { toque = !!e.target.closest('.op'); });
    form.addEventListener('keydown', e => { toque = false; if (e.key === 'Enter' && e.target.type === 'radio') { e.preventDefault(); adiante(); } });

    // No celular, a altura acompanha o teclado: as setas ficam sempre à vista.
    const vv = window.visualViewport, mede = () => { dlg.style.setProperty('--alto', vv.height + 'px'); dlg.style.top = Math.max(0, Math.min(vv.offsetTop, innerHeight - vv.height)) + 'px'; };
    function abrir(o) {
      if (dlg.open) return; o = o || {};
      if (o.valores) P.forEach(p => { if (p.outro && o.valores[p.outro.nome] && !valor(p.outro)) form.elements[p.outro.nome].value = o.valores[p.outro.nome]; if (o.valores[p.nome] && !valor(p)) form.elements[p.nome].value = p.tipo === 'whatsapp' ? mascara(o.valores[p.nome]) : o.valores[p.nome]; });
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
