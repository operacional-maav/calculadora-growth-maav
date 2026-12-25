// ============================================================================
// CADASTRO, RESULTADO E MEDIÇÃO
// - O cadastro vem antes da calculadora e a aplicação para o diagnóstico vem no
//   fim. Os dois formulários ficam no acesso.js, igual ao das ferramentas do site.
// - Aqui a simulação é guardada no contato de quem mexeu nos campos.
// - Eventos no dataLayer, sem dado pessoal: calculadora_inicio, ferramenta_lead
//   (cadastro gravado) e ferramenta_aplicacao (aplicação gravada).
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  const PARADO = 15000; // espera a pessoa parar de mexer para guardar a simulação
  const reais = (v) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;
  const campos = document.querySelector(".inputs-panel");
  let mexeu = false, relogio = null, envios = 0;

  const simulacao = () => {
    const { entradas, resultados } = window.maavSimulacao;
    return { texto: `${reais(resultados.faturamento)} por mês, com ${resultados.vendas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vendas`, respostas: entradas, resultado: resultados };
  };
  // Sem mexer nos campos, os números são só os de exemplo: não vão como resultado da pessoa.
  ACESSO.resumo = () => (mexeu ? simulacao() : null);

  campos.addEventListener("input", () => {
    if (!mexeu) (window.dataLayer = window.dataLayer || []).push({ event: "calculadora_inicio" });
    mexeu = true;
    clearTimeout(relogio);
    if (envios < 2) relogio = setTimeout(() => { envios++; const { respostas, resultado } = simulacao(); ACESSO.resultado({ respostas, resultado }); }, PARADO);
  });

  const mostrar = () => { if (ACESSO.liberado()) ACESSO.aplicacao(true); };
  addEventListener("maav-acesso", mostrar);
  mostrar();
});
