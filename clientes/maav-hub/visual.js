// Apenas visual: repete o faturamento já calculado pelo script.js numa barra
// fixa no celular e esconde a barra quando o painel de resultados aparece.
document.addEventListener("DOMContentLoaded", () => {
  const origem = document.getElementById("faturamentoRes");
  const copia = document.getElementById("mobileFaturamento");
  const barra = document.getElementById("mobileResult");
  const copiar = () => { copia.textContent = origem.textContent; };

  new MutationObserver(copiar).observe(origem, { childList: true, characterData: true, subtree: true });
  copiar();

  // Visível só enquanto a pessoa está nos campos, antes de chegar aos resultados.
  const atualizar = () => {
    const campos = document.querySelector(".inputs-panel").getBoundingClientRect();
    const resultados = document.getElementById("results-panel").getBoundingClientRect();
    barra.classList.toggle("on", campos.top < innerHeight * 0.75 && resultados.top > innerHeight - 90);
  };
  addEventListener("scroll", atualizar, { passive: true });
  addEventListener("resize", atualizar);
  atualizar();
});
