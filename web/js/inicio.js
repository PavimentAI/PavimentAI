// Página inicial, exibida antes do login (endereço sem "#/...").
function telaInicial() {
  const el = document.createElement("div");
  el.className = "lp";
  el.innerHTML = `<header class="lp-escuro"><div class="lp-wrap"><a class="lp-marca" href="#/" data-ir="lp-inicio"><img src="img/lp/logo.png" alt=""><span>Paviment<b>AI</b></span></a><nav><a href="#/" data-ir="lp-inicio">Início</a><a href="#/" data-ir="lp-tecnologia">Tecnologia</a><a href="#/" data-ir="lp-como">Como funciona</a><a href="#/" data-ir="lp-equipe">Equipe</a><a href="#/" data-ir="lp-contato">Contato</a></nav><a class="lp-btn" href="#/entrar">Conheça o projeto →</a></div></header>
<main>
<section id="lp-inicio" class="lp-escuro"><div class="lp-hero"><div>
<h1>Tecnologia que transforma ruas em <strong>caminhos melhores.</strong></h1>
<p>O PavimentAI é um projeto que propõe combinar registros de cidadãos e, futuramente, monitoramento assistido por tecnologia para apoiar cidades mais acessíveis e bem cuidadas.</p>
<a class="lp-btn" href="#/" data-ir="lp-tecnologia">Explore a tecnologia</a><a class="lp-btn lp-borda" href="#/" data-ir="lp-como">Ver como funciona</a>
</div><figure class="lp-hero-figura"><img src="img/lp/hero.jpg" alt="Ilustração conceitual de um caminhão que poderia ser equipado para monitorar as vias"><figcaption>Ilustração conceitual — o monitoramento por veículos ainda não está em operação.</figcaption></figure></div></section>
<div class="lp-wrap lp-numeros" id="lp-numeros"><div><b data-lp="cidades">—</b>cidades atendidas</div><div><b data-lp="ocorrencias">—</b>ocorrências registradas</div><div><b>YOLO11n</b>modelo de detecção</div><div><b>GPS</b>georreferenciamento</div></div>
<section id="lp-como" class="lp-wrap lp-bloco lp-processo"><div>
<h2 class="lp-titulo">Como a proposta poderá funcionar.</h2>
<p>A proposta é utilizar câmeras convencionais em veículos já existentes, como caminhões de coleta de lixo, para futuramente identificar buracos e deficiências nas vias. Essa integração ainda não está em operação.</p>
<a class="lp-btn" href="#/" data-ir="lp-tecnologia">Entenda o processo →</a></div><ol class="lp-passos"><li>Câmera captura<img src="img/lp/camera.jpg" alt=""></li><li>IA identifica<img src="img/lp/ia.jpg" alt=""></li><li>GPS georreferencia<img src="img/lp/gps.jpg" alt=""></li><li>Plataforma organiza<img src="img/lp/notebook.jpg" alt=""></li></ol></section>
<section id="lp-tecnologia" class="lp-escuro"><div class="lp-wrap lp-hardware"><div>
<h2 class="lp-titulo">Tecnologia embarcada, pensada para a frota que já existe.</h2>
<p>O projeto prevê o uso de um Raspberry Pi 5, câmeras e GPS como uma possível solução embarcada de baixo custo. A integração ao veículo faz parte da proposta e ainda não está em operação.</p>
</div><img src="img/lp/hardware.jpg" alt="Câmera web, GPS, Raspberry Pi 5 de 4 GB e case de proteção"></div></section>
<section class="lp-wrap lp-bloco lp-acesso"><img src="img/lp/celular.jpg" alt="Pessoa usando o celular para registrar um problema de acessibilidade"><div>
<h2>A cidade também é construída por quem vive nela.</h2>
<p>O aplicativo permite que cidadãos registrem problemas na via e situações que dificultam a acessibilidade, como calçadas danificadas, obstáculos e falta de rampas. O monitoramento automático por veículos é uma etapa futura da proposta.</p>
<a class="lp-btn" href="#/entrar">Registrar uma denúncia pelo app →</a></div>
<div class="lp-denuncia"><div class="lp-icone" aria-hidden="true">♿</div><h3>Denuncie problemas de acessibilidade</h3><p>Tire uma foto, descreva o problema e envie sua denúncia pelo aplicativo. Juntos por uma cidade mais acessível para todos.</p></div></section>
<section class="lp-wrap lp-impacto"><div class="lp-painel lp-escuro"><div class="lp-painel-info">
<b>Dados públicos da plataforma</b><dl><dt>Cidades atendidas</dt><dd data-lp="cidades">—</dd><dt>Ocorrências abertas</dt><dd data-lp="abertas">—</dd><dt>Ocorrências resolvidas</dt><dd data-lp="resolvidas">—</dd>
<dt>Ocorrências registradas nos últimos 6 meses</dt><dd class="lp-grafico" id="lp-grafico" aria-label="Gráfico de ocorrências registradas nos últimos seis meses"></dd></dl></div></div>
<div><h2>Benefícios esperados para as cidades</h2><p>Se implementada, a solução poderá aproveitar veículos municipais, ampliar a cobertura das vias e apoiar decisões de manutenção urbana.</p>
<ul class="lp-lista"><li>Uso de veículos existentes</li><li>Monitoramento de baixo custo</li><li>Cobertura recorrente</li><li>Apoio à decisão</li></ul></div></section>
<section id="lp-equipe" class="lp-wrap lp-equipe"><div><h2 class="lp-titulo">Nossa equipe</h2><p>Um projeto desenvolvido por alunos da ETEC Maria Cristina de Medeiros, com orientação especializada.</p></div>
<div class="lp-pessoa"><img src="img/lp/Joao.jpeg" alt="">João Pedro Ronchi Gabini</div><div class="lp-pessoa"><img src="img/lp/Rebeca.jpeg" alt="">Rebeca Santos Silva</div><div class="lp-pessoa"><img src="img/lp/Victoria.jpeg" alt="">Victoria Américo Nunes</div>
<div class="lp-orient"><b>Orientadores</b><span><img src="img/lp/Anderson.jpeg" alt="">Anderson Silva Vanin</span><span><img src="img/lp/Cintia.jpeg" alt="">Cintia Maria de Araújo Pinho</span></div></section>
</main>
<footer id="lp-contato" class="lp-escuro"><div class="lp-wrap"><a class="lp-marca" href="#/" data-ir="lp-inicio"><img src="img/lp/logo.png" alt=""><span>Paviment<b>AI</b></span></a><span>Cidades mais inteligentes,<br>ruas mais seguras.</span><nav><a href="#/" data-ir="lp-inicio">Início</a><a href="#/" data-ir="lp-tecnologia">Tecnologia</a><a href="#/" data-ir="lp-como">Como funciona</a><a href="#/" data-ir="lp-equipe">Equipe</a><a href="#/" data-ir="lp-contato">Contato</a></nav></div>
<div class="lp-wrap lp-base"><span>© 2026 PavimentAI. Todos os direitos reservados.</span><span>ETEC Maria Cristina de Medeiros · Ribeirão Pires - SP</span></div></footer>`;
  // rola até a seção sem mudar o endereço, que é usado pelo roteador
  el.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ir]");
    if (!a) return;
    e.preventDefault();
    el.querySelector("#" + a.dataset.ir).scrollIntoView({ behavior: "smooth" });
  });

  fetch(API + "/publico/resumo")
    .then((r) => r.ok ? r.json() : Promise.reject(new Error("Resumo indisponível")))
    .then((dados) => {
      el.querySelectorAll("[data-lp='cidades']").forEach((n) => { n.textContent = new Intl.NumberFormat("pt-BR").format(dados.cidades); });
      el.querySelectorAll("[data-lp='ocorrencias']").forEach((n) => { n.textContent = new Intl.NumberFormat("pt-BR").format(dados.ocorrencias); });
      el.querySelectorAll("[data-lp='abertas']").forEach((n) => { n.textContent = new Intl.NumberFormat("pt-BR").format(dados.abertas); });
      el.querySelectorAll("[data-lp='resolvidas']").forEach((n) => { n.textContent = new Intl.NumberFormat("pt-BR").format(dados.resolvidas); });

      const grafico = el.querySelector("#lp-grafico");
      const meses = dados.por_mes || [];
      const maximo = Math.max(1, ...meses.map((m) => m.total));
      grafico.replaceChildren(...meses.map((m) => {
        const barra = document.createElement("span");
        barra.className = "lp-grafico-item";
        barra.title = `${m.mes}: ${m.total} ocorrência${m.total === 1 ? "" : "s"}`;
        barra.innerHTML = `<i style="--h:${Math.max(3, (m.total / maximo) * 100)}%"></i><small>${m.mes}</small>`;
        return barra;
      }));
    })
    .catch(() => {
      el.querySelectorAll("[data-lp]").forEach((n) => { n.textContent = "Indisponível"; });
      const grafico = el.querySelector("#lp-grafico");
      if (grafico) grafico.textContent = "Dados temporariamente indisponíveis.";
    });
  return el;
}