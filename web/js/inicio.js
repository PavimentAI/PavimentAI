// Página inicial, exibida antes do login (endereço sem "#/...").
function telaInicial() {
  const el = document.createElement("div");
  el.className = "lp";
  const ir = (id, t, c = "") => `<a class="${c}" href="#/" data-ir="lp-${id}">${t}</a>`;
  // Usa a foto em alta de img/hd/ se existir; senão, a imagem atual.
  const img = (nome, alt) => `<img src="img/hd/${nome}.jpg" onerror="this.onerror=null;this.src='img/lp/${nome}.jpg'" alt="${alt}">`;
  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    alvo: "M12 5a7 7 0 100 14 7 7 0 000-14zM12 2v5M12 17v5M2 12h5M17 12h5",
    pino: "M12 21s7-6 7-12a7 7 0 00-14 0c0 6 7 12 7 12zM12 11a2 2 0 100-4 2 2 0 000 4z",
    barras: "M5 20v-6M12 20V9M19 20V4", escudo: "M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6",
    camera: "M3 8h4l2-3h6l2 3h4v11H3zM12 16a3 3 0 100-6 3 3 0 000 6z", chip: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  };
  const marca = `<img src="img/lp/logo.png" alt=""><span>Paviment<b>AI</b></span>`;
  const titulo = "Cidades melhores começam com ruas que podemos enxergar.".split(" ")
    .map((p, i) => `<span class="pal${i > 6 ? " ouro" : ""}" style="--i:${i}">${p}</span>`).join(" ");
  const fluxos = {
    cidadao: [
      ["img/hd/app.png", "1. Registro", "O cidadão fotografa o problema e envia com a localização."],
      ["img/hd/rua.jpg", "2. Análise por IA", "O modelo YOLO11n procura buracos na foto. A acessibilidade é informada pela pessoa."],
      ["img/lp/mapa.jpg", "3. Mapa", "A localização do celular ou da foto posiciona a ocorrência."],
      ["img/hd/laptop.png", "4. Gestão", "A prefeitura prioriza e atualiza o status. Os números na tela são ilustrativos."],
      ["img/hd/app.png", "5. Acompanhamento", "O cidadão consulta o andamento do seu registro."],
    ],
    caminhao: [
      ["img/lp/hero.jpg", "1. Coleta de imagens", "Uma câmera no caminhão registraria as ruas durante a rota normal de coleta."],
      ["img/hd/raspberry.png", "2. Processamento a bordo", "Um Raspberry Pi 5 executaria o modelo para procurar buracos."],
      ["img/hd/gnss.png", "3. Localização", "O receptor GNSS informaria onde cada buraco foi visto."],
      ["img/lp/mapa.jpg", "4. Envio ao mapa", "As detecções seriam enviadas à plataforma, evitando repetir o mesmo ponto."],
      ["img/hd/laptop.png", "5. Gestão", "A prefeitura conferiria, priorizaria e acompanharia. Os números na tela são ilustrativos."],
    ],
  };
  const lista = (a) => `<ul class="checks">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  el.innerHTML = `
<header class="esc"><div class="w">${ir("inicio", marca, "marca")}
<nav>${ir("inicio", "Início")}${ir("sobre", "O que é")}${ir("como", "Como funciona")}${ir("antes", "Antes e depois")}${ir("tec", "Tecnologia")}${ir("equipe", "Equipe")}</nav>
<a class="btn borda" href="#/entrar">Entrar</a><a class="btn" href="#/cadastro">Cadastrar-se</a></div><i id="lp-prog"></i></header>
<main>
<section id="lp-inicio" class="lp-h esc"><img src="img/hd/rua.jpg" alt="Rua ao entardecer com um buraco destacado">
<div class="w"><h1>${titulo}</h1><p class="sobe">O PavimentAI é um sistema de detecção e mapeamento de buracos, com registro de problemas de acessibilidade, que utiliza visão computacional.</p>
<p class="sobe">${ir("como", "Conheça a tecnologia →", "btn")} <a class="btn borda" href="#/entrar">Acessar a plataforma →</a></p></div><small>Imagem ilustrativa</small></section>
<div class="faixa w">${[[I.alvo, "Detecção de buracos com IA"], [I.pino, "Georreferenciamento das ocorrências"], [I.barras, "Gestão organizada"], [I.escudo, "Cidades mais seguras e acessíveis"]].map(([d, t]) => `<div class="surge">${ic(d)}<span>${t}</span></div>`).join("")}</div>
<section id="lp-como" class="esc"><div class="w"><h2 class="surge">Como funciona?</h2><p class="surge">Use as setas, o teclado ou arraste para conhecer cada etapa.</p>
<div class="abas surge"><button data-f="cidadao">Pelo cidadão</button><button data-f="caminhao">Pelo caminhão de coleta <small>proposta futura</small></button></div>
<div class="carro surge" tabindex="0" role="region" aria-label="Etapas do PavimentAI"><button class="seta" data-p="-1" aria-label="Etapa anterior">‹</button>
<div class="palco">${[0, 1, 2, 3, 4].map((i) => `<figure class="slide" data-i="${i}"><img alt="" draggable="false"></figure>`).join("")}</div>
<button class="seta" data-p="1" aria-label="Próxima etapa">›</button></div>
<div id="lp-detalhe" aria-live="polite"></div><div class="pontos">${[0, 1, 2, 3, 4].map((i) => `<button data-i="${i}" aria-label="Etapa ${i + 1}"></button>`).join("")}</div></div></section>
<section id="lp-antes" class="w"><h2 class="surge">Antes e depois da detecção</h2><p class="surge">Arraste a linha para comparar.</p>
<div class="comp surge"><img src="img/hd/buraco.jpg" alt="Foto de um buraco no asfalto"><div class="depois"><img src="img/hd/buraco.jpg" alt=""><span class="caixa"><b>Buraco detectado</b></span></div><i></i><input type="range" min="0" max="100" value="50" aria-label="Comparar antes e depois"></div>
<small>Simulação ilustrativa: a marcação foi desenhada para explicar a ideia e não é resultado do modelo.</small></section>
<section id="lp-sobre" class="w duas">
<article class="cartao surge"><div class="lp-t"><h2>Para o <em>cidadão</em></h2><p>Registre ocorrências de forma simples.</p></div>
<div class="fotos um"><figure><img src="img/hd/app.png" alt="Ilustração do registro pelo celular"></figure></div>
${lista(["Buracos na via", "Problemas de acessibilidade", "Envio de fotos e localização", "Acompanhamento do status"])}<a class="btn" href="#/entrar">Registrar ocorrência →</a></article>
<article class="cartao surge"><div class="lp-t"><h2>Para a <em>gestão municipal</em></h2><p>Visualize, analise e priorize os atendimentos.</p></div>
<div class="fotos um"><figure><img src="img/hd/laptop.png" alt="Ilustração do painel em um notebook"></figure></div>
${lista(["Mapa georreferenciado", "Relatório para planilha", "O que resolver primeiro", "Histórico de cada ocorrência"])}<a class="btn" href="#/entrar">Acessar painel →</a></article></section>
<section id="lp-tec" class="w duas meio"><div class="surge"><h2>Tecnologia pensada para ser de baixo custo</h2><p>Visão computacional com YOLO, mapa e banco de dados espacial. A proposta futura leva câmera, GPS e Raspberry Pi a veículos que já circulam pela cidade.</p>
<dl>${[["ocorrencias", "Ocorrências registradas"], ["resolvidas", "Resolvidas"], ["cidades", "Cidades cadastradas"]].map(([k, t]) => `<div><dd data-lp="${k}">—</dd><dt>${t}</dt></div>`).join("")}</dl><small>Dados desta instalação, que podem incluir testes.</small></div>
<figure class="surge flutua"><img src="img/hd/raspberry.png" alt="Placa Raspberry Pi 5"></figure></section>
<section class="impacto esc">${img("cidade", "Vista da cidade")}<div class="w surge"><h2>Por cidades mais inteligentes e acessíveis</h2><p>Alinhado ao ODS 11 da ONU: Cidades e Comunidades Sustentáveis.</p></div></section>
<section id="lp-equipe" class="w"><h2 class="surge">Nossa equipe</h2><p class="surge">Estudantes da ETEC Professora Maria Cristina de Medeiros, Centro Paula Souza.</p>
<div class="equipe">${[["Joao", "João Pedro Ronchi Gabini"], ["Rebeca", "Rebeca Santos Silva"], ["Victoria", "Victoria Américo Nunes"]].map(([f, n], i) => `<figure class="surge" style="--i:${i}"><img src="img/lp/${f}.jpeg" alt="${n}"><figcaption>${n}</figcaption></figure>`).join("")}</div>
<p class="surge"><b>Orientadores:</b> Prof. Anderson Silva Vanin e Profª Cíntia Maria de Araújo Pinho</p></section>
</main>
<footer class="esc"><div class="w">${ir("inicio", marca, "marca")}<span>Construindo uma cidade melhor, juntos.</span><a href="https://github.com/PavimentAI/PavimentAI">GitHub</a><a href="termos.html">Termos e privacidade</a></div></footer>`;

  // Animações
  const surgem = el.querySelectorAll(".surge");
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); obs.unobserve(e.target); } }), { threshold: 0.15 });
    surgem.forEach((n) => obs.observe(n));
  } else surgem.forEach((n) => n.classList.add("visto"));
  // Carrossel
  const slides = el.querySelectorAll(".slide"), pontos = el.querySelectorAll(".pontos button"), n = 5;
  let itens = fluxos.cidadao;
  let atual = 0;
  const mostrar = (i) => {
    atual = (i + n) % n;
    slides.forEach((sl, k) => { let d = (k - atual + n) % n; if (d > n / 2) d -= n; sl.dataset.pos = Math.abs(d) > 1 ? "fora" : d; });
    pontos.forEach((b, k) => b.classList.toggle("ativo", k === atual));
    el.querySelector("#lp-detalhe").innerHTML = `<div><h3>${itens[atual][1]}</h3><p>${itens[atual][2]}</p></div>`;
  };
  const abas = el.querySelectorAll(".abas button");
  const trocar = (f) => {
    itens = fluxos[f];
    slides.forEach((sl, k) => { const im = sl.querySelector("img"); im.src = itens[k][0]; im.alt = itens[k][1]; });
    abas.forEach((b) => { b.classList.toggle("ativo", b.dataset.f === f); b.setAttribute("aria-pressed", b.dataset.f === f); });
    mostrar(0);
  };
  abas.forEach((b) => { b.onclick = () => trocar(b.dataset.f); });
  el.querySelectorAll(".seta").forEach((b) => { b.onclick = () => mostrar(atual + Number(b.dataset.p)); });
  pontos.forEach((b) => { b.onclick = () => mostrar(Number(b.dataset.i)); });
  slides.forEach((sl) => { sl.onclick = () => mostrar(Number(sl.dataset.i)); });
  const carro = el.querySelector(".carro");
  carro.onkeydown = (e) => { if (e.key === "ArrowLeft") mostrar(atual - 1); if (e.key === "ArrowRight") mostrar(atual + 1); };
  let x0 = null;
  carro.onpointerdown = (e) => { x0 = e.clientX; };
  carro.onpointerup = (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mostrar(atual + (e.clientX < x0 ? 1 : -1)); x0 = null; };
  trocar("cidadao");
  // Antes e depois
  const comp = el.querySelector(".comp");
  comp.querySelector("input").oninput = (e) => comp.style.setProperty("--p", e.target.value + "%");

  const rolar = () => {
    if (!el.isConnected) return;
    const h = document.documentElement;
    el.querySelector("#lp-prog").style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + "%";
  };
  window.addEventListener("scroll", rolar, { passive: true });

  el.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ir]");
    if (!a) return;
    e.preventDefault();
    el.querySelector("#" + a.dataset.ir).scrollIntoView({ behavior: "smooth" });
  });

  fetch(API + "/publico/resumo")
    .then((r) => r.ok ? r.json() : Promise.reject(new Error("Resumo indisponível")))
    .then((dados) => el.querySelectorAll("[data-lp]").forEach((n) => {
      const alvo = Number(dados[n.dataset.lp]) || 0, inicio = performance.now();
      const passo = (t) => { const f = Math.min(1, Math.max(0, (t - inicio) / 1200)); n.textContent = Math.round(alvo * f).toLocaleString("pt-BR"); if (f < 1) requestAnimationFrame(passo); };
      requestAnimationFrame(passo);
    }))
    .catch(() => {});

  return el;
}