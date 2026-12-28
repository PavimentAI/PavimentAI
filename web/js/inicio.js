// Página inicial, exibida antes do login (endereço sem "#/...").
function telaInicial() {
  const el = document.createElement("div");
  el.className = "lp";
  el.innerHTML = `<header class="lp-escuro"><div class="lp-wrap"><a class="lp-marca" href="#/" data-ir="lp-inicio"><img src="img/lp/logo.png" alt=""><span>Paviment<b>AI</b></span></a><nav><a href="#/" data-ir="lp-inicio">Início</a><a href="#/" data-ir="lp-tecnologia">Tecnologia</a><a href="#/" data-ir="lp-como">Como funciona</a><a href="#/" data-ir="lp-equipe">Equipe</a><a href="#/" data-ir="lp-contato">Contato</a></nav><a class="lp-btn" href="#/entrar">Conheça o projeto →</a></div></header>
<main>
<section id="lp-inicio" class="lp-escuro"><div class="lp-hero"><div>
<h1>Tecnologia que transforma ruas em <strong>caminhos melhores.</strong></h1>
<p>Uma plataforma inteligente que identifica problemas na infraestrutura urbana e conecta cidadãos e gestão pública para construir cidades mais acessíveis e bem cuidadas.</p>
<a class="lp-btn" href="#/" data-ir="lp-tecnologia">Explore a tecnologia</a><a class="lp-btn lp-borda" href="#/" data-ir="lp-como">Ver como funciona</a>
</div><img src="img/lp/hero.jpg" alt="Caminhão de coleta detectando um buraco na rua"></div></section>
<div class="lp-wrap lp-numeros"><div><b>2.495</b>imagens</div><div><b>8.917</b>anotações</div><div><b>YOLO11n</b>modelo de detecção</div><div><b>0,8275</b>recall</div></div>
<section id="lp-como" class="lp-wrap lp-bloco lp-processo"><div>
<h2 class="lp-titulo">Da rua ao mapa.<br>Sem um veículo exclusivo.</h2>
<p>Utilizamos câmeras convencionais em veículos já existentes, como caminhões de coleta de lixo, para identificar buracos e deficiências nas vias em tempo real.</p>
<a class="lp-btn" href="#/" data-ir="lp-tecnologia">Entenda o processo →</a></div><ol class="lp-passos"><li>Câmera captura<img src="img/lp/camera.jpg" alt=""></li><li>IA identifica<img src="img/lp/ia.jpg" alt=""></li><li>GPS georreferencia<img src="img/lp/gps.jpg" alt=""></li><li>Plataforma organiza<img src="img/lp/notebook.jpg" alt=""></li></ol></section>
<section id="lp-tecnologia" class="lp-escuro"><div class="lp-wrap lp-hardware"><div>
<h2 class="lp-titulo">Tecnologia embarcada, pensada para a frota que já existe.</h2>
<p>Utilizamos o Raspberry Pi 5, um hardware compacto, eficiente e de baixo custo, aliado a câmeras e GPS para levar inteligência às ruas de forma acessível.</p>
</div><img src="img/lp/hardware.jpg" alt="Câmera web, GPS, Raspberry Pi 5 de 4 GB e case de proteção"></div></section>
<section class="lp-wrap lp-bloco lp-acesso"><img src="img/lp/celular.jpg" alt="Celular fotografando uma vaga acessível"><div>
<h2>A cidade também é construída por quem vive nela.</h2>
<p>Além do monitoramento automático, o PavimentAI permite que qualquer cidadão registre problemas na via e situações que dificultam a acessibilidade, como calçadas danificadas, obstáculos e falta de rampas.</p>
<a class="lp-btn" href="#/entrar">Registrar uma denúncia pelo app →</a></div>
<div class="lp-denuncia"><div class="lp-icone" aria-hidden="true">♿</div><h3>Denuncie problemas de acessibilidade</h3><p>Tire uma foto, descreva o problema e envie sua denúncia pelo aplicativo. Juntos por uma cidade mais acessível para todos.</p></div></section>
<section class="lp-wrap lp-impacto"><div class="lp-painel lp-escuro"><img src="img/lp/mapa.jpg" alt="Mapa com ocorrências marcadas"><dl>
<b>Detalhes da ocorrência</b><dt>Localização</dt><dd>-23.7054, -46.4102</dd><dt>Data da detecção</dt><dd>22/06/2026 - 14:32</dd><dd><span class="lp-alta">⚠ Prioridade: Alta</span></dd>
<dt>Ocorrências na cidade, jan. a jun.</dt><dd class="lp-grafico"><i style="--h:35%"></i><i style="--h:50%"></i><i style="--h:60%"></i><i style="--h:55%"></i><i style="--h:75%"></i><i style="--h:95%"></i></dd></dl></div>
<div><h2>Impacto real para as cidades</h2><p>Uma solução inteligente que aproveita os veículos municipais, reduz custos e aumenta a cobertura das vias, auxiliando na tomada de decisões e na manutenção urbana.</p>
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
  return el;
}