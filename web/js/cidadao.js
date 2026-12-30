// Área do cidadão: início, registro (5 etapas), minhas ocorrências, acompanhamento, mapa, notificações.

// ---------------------------------------------------------------- componentes de mapa (usados também pela gestão)
const CENTRO_PADRAO = [-14.235, -51.925];

function centroInicial(idArea) {
  const f = contornoDaCidade(idArea);
  return f ? { centro: centroDaArea(f), zoom: 14 } : { centro: CENTRO_PADRAO, zoom: 4 };
}

// Mapa com ocorrências. opts: {idArea, verificacao, tipo, periodoDias, clusters, aoClicar, filtroExtra, aoLegenda}
function mapaPainel(opts) {
  const el = h("div", { class: "mapa mapa-alto", "aria-label": "Mapa de ocorrências" });
  const aviso = h("div", { class: "ajuda", style: { position: "absolute", top: "12px", left: "60px", zIndex: 500, background: "#fff", padding: "6px 10px", borderRadius: "10px", display: "none" } });
  const legenda = h("div", { class: "legenda" },
    h("span", {}, h("i", { class: "pin pin-vermelho", style: { width: "16px", height: "16px", display: "inline-block", transform: "none", borderRadius: "50%" } }), "Buraco"),
    h("span", {}, h("i", { class: "pin pin-amarelo", style: { width: "16px", height: "16px", display: "inline-block", transform: "none", borderRadius: "50%" } }), "Acessibilidade"),
    h("span", {}, h("i", { class: "pin pin-verde", style: { width: "16px", height: "16px", display: "inline-block", transform: "none", borderRadius: "50%" } }), "Resolvida"));
  const wrap = h("div", { class: "mapa-w" }, el, aviso, legenda);

  let m = null;
  const camadaPins = L.layerGroup();
  const camadaClusters = L.layerGroup();
  const camadaLocal = L.layerGroup();
  let posicaoPendente = null;
  let feats = [];
  let lastReq = 0;

  function focarPosicao(posicao) {
    if (!m) {
      posicaoPendente = posicao;
      return;
    }
    const latlon = [posicao.latitude, posicao.longitude];
    m.setView(latlon, 16);
    camadaLocal.clearLayers();
    L.circle(latlon, {
      radius: Math.max(20, Math.min(posicao.precisao || 50, 1000)),
      color: "#2878c8",
      weight: 1,
      fillColor: "#2878c8",
      fillOpacity: 0.12,
    }).addTo(camadaLocal);
    L.circleMarker(latlon, {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#2878c8",
      fillOpacity: 1,
    }).bindPopup("Você está aqui").addTo(camadaLocal);
  }

  function filtrar() {
    const lim = opts.periodoDias ? diasAtras(opts.periodoDias).getTime() : 0;
    return feats.filter((f) => (!lim || new Date(f.properties.criado_em).getTime() >= lim)
      && (!opts.filtroExtra || opts.filtroExtra(f)));
  }
  function desenhar() {
    camadaPins.clearLayers();
    filtrar().forEach((f) => {
      const [cor, icone] = corPin(f);
      const mk = L.marker([f.geometry.coordinates[1], f.geometry.coordinates[0]], { icon: pinIcone(cor, icone) });
      mk.on("click", () => opts.aoClicar && opts.aoClicar(f));
      camadaPins.addLayer(mk);
    });
    if (opts.aoLegenda) opts.aoLegenda(filtrar());
  }
  async function carregar() {
    if (!m) return;
    const b = limitesMapa(m);
    const reqId = ++lastReq;
    if (b.lat_max - b.lat_min > 10 || b.lon_max - b.lon_min > 10) {
      aviso.textContent = "Dê mais zoom no mapa para ver as ocorrências.";
      aviso.style.display = "block";
      return;
    }
    aviso.style.display = "none";
    try {
      const q = comArea({ ...b, verificacao: opts.verificacao || "verificadas", limite: 2000 });
      if (opts.idArea && !q.id_area) q.id_area = opts.idArea;
      if (opts.tipo) q.tipo = opts.tipo;
      const r = await api("GET", "/ocorrencias/mapa", { query: q, semAuth: !sessao.logada });
      if (reqId !== lastReq) return;
      feats = r.features;
      desenhar();
      if (r.truncado) { aviso.textContent = "Muitas ocorrências nesta área. Dê mais zoom."; aviso.style.display = "block"; }
    } catch (e) {
      aviso.textContent = e.message;
      aviso.style.display = "block";
    }
    if (opts.clusters) carregarClusters(b, reqId);
  }
  async function carregarClusters(b) {
    camadaClusters.clearLayers();
    try {
      const q = comArea({ ...b, dias: 30, tamanho_celula_m: 250, minimo_ocorrencias: 3, verificacao: opts.verificacao || "verificadas" });
      if (opts.idArea && !q.id_area) q.id_area = opts.idArea;
      const r = await api("GET", "/ocorrencias/clusters", { query: q, semAuth: !sessao.logada });
      r.features.forEach((f) => {
        const nivel = f.properties.nivel_concentracao;
        const cls = nivel === "alta" ? "cluster-alta" : nivel === "moderada" ? "cluster-moderada" : "";
        const icon = L.divIcon({
          className: "pin-wrap",
          html: `<div class="cluster ${cls}" style="width:${34 + Math.min(20, f.properties.total_ocorrencias * 2)}px;height:${34 + Math.min(20, f.properties.total_ocorrencias * 2)}px">${f.properties.total_ocorrencias}</div>`,
          iconSize: [54, 54], iconAnchor: [27, 27],
        });
        L.marker([f.geometry.coordinates[1], f.geometry.coordinates[0]], { icon, interactive: false }).addTo(camadaClusters);
      });
    } catch (e) { /* concentração é apoio visual: falha silenciosa */ }
  }

  setTimeout(() => {
    const c = centroInicial(opts.idArea);
    m = criarMapa(el, c.centro, c.zoom);
    camadaPins.addTo(m);
    camadaClusters.addTo(m);
    camadaLocal.addTo(m);
    m.on("moveend", debounce(carregar, 400));
    if (posicaoPendente) {
      const posicao = posicaoPendente;
      posicaoPendente = null;
      focarPosicao(posicao);
    }
    carregar();
  }, 0);

  return {
    el: wrap,
    atualizar() { desenhar(); },
    recarregar() { carregar(); },
    alternarClusters(on) {
      opts.clusters = on;
      if (!m) return;
      if (on) carregarClusters(limitesMapa(m)); else camadaClusters.clearLayers();
    },
    irPara: focarPosicao,
    mapa: () => m,
    filtrados: filtrar,
  };
}

// miniatura da 1ª foto de uma ocorrência (com cache)
const cacheMiniatura = new Map();
async function miniaturaDe(id) {
  if (cacheMiniatura.has(id)) return cacheMiniatura.get(id);
  const p = (async () => {
    try {
      const fotos = await api("GET", `/ocorrencias/${id}/fotos`);
      if (!fotos.length) return null;
      return await imagemUrl(fotos[0].url);
    } catch (e) { return null; }
  })();
  cacheMiniatura.set(id, p);
  return p;
}
function imgMini(id, classe = "miniatura") {
  const img = h("img", { class: classe, alt: "", loading: "lazy" });
  miniaturaDe(id).then((u) => { if (u) img.src = u; else img.replaceWith(h("div", { class: classe, style: { display: "grid", placeItems: "center", color: "#7b7a72" }, html: ic("image", 20) })); });
  return img;
}

function cartaoOcorrencia(o, extra) {
  const [rot, cor] = situacaoCidadao(o);
  return h("a", { class: "item", href: "#/ocorrencia/" + o.id_ocorrencia },
    imgMini(o.id_ocorrencia, "miniatura"),
    h("div", { class: "corpo" },
      h("div", { class: "titulo" }, `#${o.id_ocorrencia} · ${o.tipo === "acessibilidade" ? "Acessibilidade" : "Buraco"}`),
      h("div", { class: "sub" }, `${o.categoria ? ROTULO_CATEGORIA[o.categoria] + " · " : ""}${fmtData(o.criado_em)}`),
      extra || null),
    badge(rot, cor));
}

// ---------------------------------------------------------------- início
rota("inicio", ["cidadao"], async () => {
  const u = sessao.usuario;
  const [pag, cont] = await Promise.all([
    api("GET", "/ocorrencias/minhas", { query: { limite: 3 } }),
    api("GET", "/ocorrencias/minhas/resumo"),
  ]);
  const itens = pag.itens;
  const kpi = (cls, icone, valor, rot) => h("div", { class: "kpi " + cls },
    h("span", { html: ic(icone, 26) }), h("div", { class: "valor" }, fmtNum(valor)), h("div", { class: "rotulo" }, rot));
  const recentes = itens.slice(0, 3).map((o) => cartaoOcorrencia(o));

  return {
    titulo: `Olá, ${u.nome.split(" ")[0]}!`,
    sub: `Bem-vindo ao PavimentAI, a plataforma de cidadania de ${nomeCidade(idAreaAtual())}.`,
    acoes: [h("a", { class: "btn btn-pri", href: "#/registrar", html: ic("camera", 20) + "<span>Registrar Ocorrência</span>" + ic("right", 18) })],
    corpo: h("div", { class: "conteudo", style: { padding: "0" } },
      h("div", { class: "linha-topo" }, h("h2", {}, "Resumo das Solicitações"), h("a", { href: "#/minhas", class: "muted", style: { textDecoration: "none" } }, "Ver todas →")),
      h("div", { class: "grade g4" },
        kpi("escuro", "alert", cont.abertas, "Abertas"),
        kpi("amarelo", "search", cont.analise, "Em análise"),
        kpi("claro", "check", cont.resolvidas, "Resolvidas"),
        kpi("cinza", "info", cont.descartadas, "Descartadas / duplicadas")),
      h("div", { class: "grade g-tudo" },
        h("div", { class: "cartao" },
          h("div", { class: "linha-topo" }, h("h3", { html: ic("clock", 20) + "<span>Últimas Atualizações</span>" })),
          itens.length ? h("div", { class: "lista" }, recentes) : vazio("Você ainda não registrou nenhuma ocorrência.", "plus"),
          itens.length ? h("div", { style: { marginTop: "10px", textAlign: "right" } }, h("a", { href: "#/notificacoes" }, "Ver todas →")) : null),
        h("div", { class: "cartao cartao-amarelo", style: { display: "flex", flexDirection: "column", justifyContent: "space-between" } },
          h("h2", { style: { fontSize: "26px", lineHeight: 1.1 } }, "Juntos por uma cidade com vias melhores!"),
          h("a", { class: "btn btn-pre", href: "#/mapa", style: { alignSelf: "flex-start", marginTop: "18px" }, html: ic("pin", 18) + "<span>Ver o mapa da cidade</span>" })))),
  };
}, { titulo: "Início" });

// ---------------------------------------------------------------- registrar (5 etapas)
const wiz = { passo: 1, tipo: null, categoria: null, gravidade: "moderado", descricao: "", fotos: [], local: null, enviando: false };
let tiposCache = null;
let rascunhoRestaurado = false;

function chaveRascunhoRegistro() {
  return sessao.usuario ? `pavimentai.registro.${sessao.usuario.id_usuario || sessao.usuario.email}` : null;
}

function abrirRascunhoDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { resolve(null); return; }
    const req = indexedDB.open("pavimentai-rascunhos", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("fotos")) req.result.createObjectStore("fotos", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function salvarRascunhoRegistro() {
  const chave = chaveRascunhoRegistro();
  if (!chave) return;
  const dados = {
    passo: wiz.passo,
    tipo: wiz.tipo,
    categoria: wiz.categoria,
    gravidade: wiz.gravidade,
    descricao: wiz.descricao,
    local: wiz.local,
    fotos: wiz.fotos.map((f) => ({ id: f.id, nome: f.arquivo.name || "foto.jpg", fonte: f.fonte, lat: f.lat, lon: f.lon })),
  };
  try { localStorage.setItem(chave, JSON.stringify(dados)); } catch (e) { /* armazenamento indisponível */ }
  abrirRascunhoDb().then((db) => {
    if (!db) return;
    const tx = db.transaction("fotos", "readwrite");
    const store = tx.objectStore("fotos");
    wiz.fotos.forEach((f) => store.put({ id: f.id, chave, blob: f.arquivo }));
  }).catch(() => {});
}

async function restaurarRascunhoRegistro() {
  if (rascunhoRestaurado) return;
  rascunhoRestaurado = true;
  const chave = chaveRascunhoRegistro();
  if (!chave) return;
  let dados = null;
  try { dados = JSON.parse(localStorage.getItem(chave) || "null"); } catch (e) { dados = null; }
  if (!dados) return;
  wiz.passo = dados.passo >= 1 && dados.passo <= 5 ? dados.passo : 1;
  wiz.tipo = dados.tipo || null;
  wiz.categoria = dados.categoria || null;
  wiz.gravidade = dados.gravidade || "moderado";
  wiz.descricao = dados.descricao || "";
  wiz.local = dados.local || null;

  const fotos = [];
  try {
    const db = await abrirRascunhoDb();
    if (db) {
      const tx = db.transaction("fotos", "readonly");
      const store = tx.objectStore("fotos");
      for (const meta of dados.fotos || []) {
        const registro = await new Promise((resolve) => {
          const req = store.get(meta.id);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        });
        if (registro && registro.chave === chave && registro.blob) {
          const arquivo = new File([registro.blob], meta.nome || "foto.jpg", { type: registro.blob.type || "image/jpeg" });
          fotos.push({ id: meta.id, arquivo, fonte: meta.fonte, lat: meta.lat, lon: meta.lon, url: URL.createObjectURL(arquivo) });
        }
      }
    }
  } catch (e) { /* fotos não restauradas */ }
  wiz.fotos = fotos;
  if (!wiz.tipo) wiz.passo = 1;
}

async function limparRascunhoRegistro() {
  const chave = chaveRascunhoRegistro();
  if (chave) {
    try { localStorage.removeItem(chave); } catch (e) {}
  }
  try {
    const db = await abrirRascunhoDb();
    if (db) {
      const tx = db.transaction("fotos", "readwrite");
      const store = tx.objectStore("fotos");
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        if (!chave || cursor.value.chave === chave) cursor.delete();
        cursor.continue();
      };
    }
  } catch (e) {}
  wiz.passo = 1; wiz.tipo = null; wiz.categoria = null; wiz.gravidade = "moderado"; wiz.descricao = ""; wiz.fotos = []; wiz.local = null;
  rascunhoRestaurado = true;
}
window.limparRascunhoRegistro = limparRascunhoRegistro;

const PASSOS = ["Fotos", "Tipo de Problema", "Descrição", "Localização", "Confirmar"];
function barraPassos() {
  return h("div", { class: "passos", role: "list" },
    PASSOS.flatMap((nome, i) => {
      const n = i + 1;
      const cls = n < wiz.passo ? "feito" : n === wiz.passo ? "ativo" : "";
      const item = h("div", { class: "passo " + cls, role: "listitem" },
        h("div", { class: "n" }, n < wiz.passo ? "✓" : n), h("span", {}, nome));
      return i < PASSOS.length - 1 ? [item, h("div", { class: "passo-linha " + (n < wiz.passo ? "feito" : "") })] : [item];
    }));
}
async function irPasso(n) {
  wiz.passo = n;
  salvarRascunhoRegistro();
  const c = document.querySelector(".conteudo");
  if (c) {
    c.replaceChildren(await montarPasso());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}
function botoesPasso({ voltar, proximo, textoProximo = "Próximo", desativado = false }) {
  return h("div", { class: "linha", style: { justifyContent: "space-between", marginTop: "10px" } },
    voltar ? h("button", { class: "btn btn-sec", onclick: voltar, html: ic("arrow-left", 18) + "<span>Voltar</span>" }) : h("a", { class: "btn btn-fan", href: "#/inicio" }, "Cancelar"),
    h("button", { class: "btn btn-pri", disabled: desativado, onclick: proximo, html: `<span>${textoProximo}</span>` + (textoProximo.startsWith("Enviar") ? "" : ic("right", 18)) }));
}

async function montarPasso() {
  if (!tiposCache) tiposCache = await api("GET", "/ocorrencias/tipos", { semAuth: true });
  if (wiz.passo === 1) return passoFotos();
  if (wiz.passo === 2) return passoTipo();
  if (wiz.passo === 3) return passoDescricao();
  if (wiz.passo === 4) return passoLocal();
  return passoConfirmar();
}

async function passoTipo() {
  if (!tiposCache) tiposCache = await api("GET", "/ocorrencias/tipos", { semAuth: true });
  const cartoes = tiposCache.map((t) => {
    const sel = wiz.tipo === t.codigo;
    return h("label", { class: "cartao", style: { cursor: "pointer", padding: 0, overflow: "hidden", border: sel ? "2px solid var(--amarelo)" : "1px solid rgba(29,29,27,.06)" } },
      h("input", { type: "radio", name: "tipo", value: t.codigo, class: "sr", checked: sel, onchange: () => { wiz.tipo = t.codigo; wiz.categoria = null; salvarRascunhoRegistro(); irPasso(2); } }),
      h("div", { style: { height: "150px", background: t.codigo === "acessibilidade" ? "linear-gradient(135deg,#f6c744,#e0a811)" : "linear-gradient(135deg,#3a3a34,#1d1d1b)", display: "grid", placeItems: "center", color: t.codigo === "acessibilidade" ? "#1d1d1b" : "#f6c744" } },
        h("span", { html: iconeTipo(t.codigo, 56) })),
      h("div", { style: { padding: "14px 16px", textAlign: "center" } },
        h("h3", { style: { justifyContent: "center" } }, t.nome),
        h("p", { class: "muted" }, t.codigo === "acessibilidade" ? "Dificuldades de acesso e mobilidade" : "Problemas na pavimentação da via")),
      sel ? h("span", { style: { position: "absolute", display: "none" } }) : null);
  });
  return h("div", { class: "form", style: { gap: "18px" } },
    barraPassos(),
    h("div", { style: { textAlign: "center" } }, h("h2", { style: { fontSize: "26px" } }, "Qual é o tipo do problema?"), h("p", { class: "muted" }, "Selecione a opção que melhor descreve a ocorrência:")),
    h("div", { class: "grade g2", style: { maxWidth: "820px", margin: "0 auto", width: "100%" } }, cartoes),
    botoesPasso({ voltar: () => irPasso(1), proximo: () => irPasso(3), desativado: !wiz.tipo }));
}

function passoDescricao() {
  const tipo = tiposCache.find((t) => t.codigo === wiz.tipo);
  const bloco = [];
  if (tipo && tipo.categorias && tipo.categorias.length) {
    bloco.push(h("div", { class: "campo" },
      h("label", {}, "Selecione o tipo de problema de acessibilidade"),
      h("div", { class: "form", style: { gap: "8px" } }, tipo.categorias.map((c) => h("label", { class: "opcao" },
        h("input", { type: "radio", name: "cat", value: c, checked: wiz.categoria === c, onchange: () => { wiz.categoria = c; salvarRascunhoRegistro(); } }),
        h("span", { html: "<span style='display:inline-grid;place-items:center'>" + ic("tool", 16) + "</span>" }),
        h("span", {}, ROTULO_CATEGORIA[c] || c))))));
  }
  if (tipo && tipo.usa_gravidade) {
    bloco.push(h("div", { class: "campo" },
      h("label", {}, `Qual a gravidade do ${tipo.nome.toLowerCase()}?`),
      h("div", { class: "opcoes-h" }, ["leve", "moderado", "grave"].map((g) => h("label", { class: "opcao" },
        h("input", { type: "radio", name: "grav", value: g, checked: wiz.gravidade === g, onchange: () => { wiz.gravidade = g; salvarRascunhoRegistro(); } }),
        h("span", {}, ROTULO_GRAV_FORM[g]))))));
  }
  const desc = h("textarea", { class: "entrada", maxlength: ALTURA_DESCRICAO, placeholder: "Ex.: Buraco grande na Rua das Flores, perto da faixa de pedestres…" }, wiz.descricao);
  const contador = h("span", { class: "ajuda" }, `${desc.value.length}/${ALTURA_DESCRICAO}`);
  desc.addEventListener("input", () => { wiz.descricao = desc.value; contador.textContent = `${desc.value.length}/${ALTURA_DESCRICAO}`; salvarRascunhoRegistro(); });
  bloco.push(h("div", { class: "campo" }, h("label", {}, "Descreva o problema (opcional)"), desc, h("div", { style: { textAlign: "right" } }, contador)));
  const ok = () => {
    if (tipo && tipo.categorias && tipo.categorias.length && !wiz.categoria) { toast("Escolha o tipo de problema de acessibilidade.", "erro"); return; }
    if (wiz.categoria === "outro" && !wiz.descricao.trim()) { toast("Descreva o problema para a opção Outro.", "erro"); return; }
    irPasso(4);
  };
  return h("div", { class: "form", style: { gap: "18px" } },
    barraPassos(),
    h("h2", { style: { fontSize: "24px" } }, "Descrição"),
    h("div", { class: "grade g2", style: { alignItems: "start" } },
      h("div", { class: "cartao", style: { padding: 0, overflow: "hidden", minHeight: "180px", display: "grid", placeItems: "center", background: "linear-gradient(135deg,#3a3a34,#1d1d1b)" } }, h("span", { html: iconeTipo(wiz.tipo, 72), style: { color: "#f6c744" } })),
      h("div", { class: "form", style: { gap: "16px" } }, bloco)),
    botoesPasso({ voltar: () => irPasso(2), proximo: ok }));
}

function passoFotos() {
  const grade = h("div", { class: "fotos" },
    wiz.fotos.map((f, i) => h("div", { class: "foto" },
      h("img", { src: f.url, alt: "Foto " + (i + 1) }),
      h("button", { class: "x", "aria-label": "Remover foto", onclick: () => {
        const removida = wiz.fotos.splice(i, 1)[0];
        if (removida && removida.url) URL.revokeObjectURL(removida.url);
        abrirRascunhoDb().then((db) => {
          if (db && removida) db.transaction("fotos", "readwrite").objectStore("fotos").delete(removida.id);
        }).catch(() => {});
        salvarRascunhoRegistro();
        irPasso(1);
      }, html: ic("x", 14) }),
      h("span", { class: "tag", style: { position: "absolute", left: "6px", bottom: "6px", padding: "2px 8px", fontSize: "11px" } }, f.fonte === "camera" ? "Câmera" : "Galeria"))),
    wiz.fotos.length < LIMITE_FOTOS ? h("button", {
      class: "foto-add", onclick: () => { adicionarFoto(true); },
      html: ic("camera", 26) + "<span>Tirar foto</span>",
    }) : null,
    wiz.fotos.length < LIMITE_FOTOS ? h("button", {
      class: "foto-add", onclick: () => { adicionarFoto(false); },
      html: ic("image", 26) + "<span>Escolher da galeria</span>",
    }) : null);
  return h("div", { class: "form", style: { gap: "18px" } },
    barraPassos(),
    h("h2", { style: { fontSize: "24px" } }, "Fotos"),
    h("div", { class: "cartao" },
      h("p", { class: "muted", style: { marginBottom: "12px" } }, `Envie até ${LIMITE_FOTOS} fotos (${wiz.fotos.length}/${LIMITE_FOTOS}). A foto da câmera precisa ser tirada no local, com a localização do aparelho. A foto da galeria precisa ter data e localização gravadas, de até 7 dias atrás.`),
      grade),
    botoesPasso({ proximo: () => { if (!wiz.fotos.length) { toast("Adicione pelo menos uma foto do problema.", "erro"); return; } irPasso(2); }, textoProximo: "Próximo" }));
}

async function adicionarFoto(camera) {
  const arq = await escolherArquivo({ camera });
  if (!arq) return;
  let lat = null, lon = null;
  if (camera) {
    const g = await lerGeolocalizacao();
    if (!g) { toast("Ative a localização do celular para registrar a foto no local.", "erro"); return; }
    lat = g.latitude; lon = g.longitude;
  }
    if (!camera) {
    const fd = new FormData();
    fd.append("arquivo", arq, arq.name || "foto.jpg");
    try {
      const local = await api("POST", "/fotos/ler-local", { arquivo: fd });
      lat = local.latitude; lon = local.longitude;
    } catch (e) { toast(e.message, "erro"); return; }
  }
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  wiz.fotos.push({ id, arquivo: arq, fonte: camera ? "camera" : "galeria", lat, lon, url: URL.createObjectURL(arq) });
  salvarRascunhoRegistro();
  irPasso(1);
}

async function verificarProximas() {
  wiz.ignorouAviso = false;
  if (wiz.tipo !== "buraco") return irPasso(5);

  let proximas = [];
  try {
    proximas = await api("GET", `/ocorrencias/proximas?latitude=${wiz.local.lat}&longitude=${wiz.local.lon}`);
  } catch (e) { /* se a busca falhar, o registro segue normalmente */ }
  if (!proximas.length) return irPasso(5);

  let janela;
  const confirmar = async (id) => {
    try {
      await api("POST", `/ocorrencias/${id}/confirmar`, { corpo: { latitude: wiz.local.lat, longitude: wiz.local.lon } });
      janela.fechar();
      await limparRascunhoRegistro();
      toast("Obrigado! Sua confirmação foi registrada.");
      location.hash = "#/ocorrencia/" + id;
    } catch (e) { toast(e.message, "erro"); }
  };

  const cartoes = await Promise.all(proximas.map(async (p) => {
    let foto = null;
    try { foto = await imagemUrl(p.foto_url); } catch (e) { /* sem imagem */ }
    return h("div", { class: "form" },
      foto ? h("img", { src: foto, class: "card-foto-ampliada", alt: "Buraco já registrado" }) : null,
      h("p", {}, `A ${p.distancia_m} m de você`),
      h("button", { class: "btn btn-pri", onclick: () => confirmar(p.id_ocorrencia) }, "Sim, é essa"));
  }));

  janela = modal({
    titulo: "É essa aqui?",
    corpo: h("div", { class: "form" },
      h("p", {}, "Já existe buraco confirmado por perto. Registrar o mesmo de propósito pode gerar punição, decidida pelo gestor."),
      cartoes),
        acoes: [{ texto: "Não, é outro buraco", classe: "btn-sec", onclick: () => { wiz.ignorouAviso = true; irPasso(5); } }],
  });
}

const LIMITE_PINO_M = 50;

const longeDaFoto = (mapa, lat, lon) => {
  const ref = wiz.fotos.find((f) => f.lat != null);
  return !!ref && mapa.distance([ref.lat, ref.lon], [lat, lon]) > LIMITE_PINO_M;
};

function passoLocal() {
  const mapaEl = h("div", { class: "mapa mapa-alto", style: { height: "360px" } });
  const coordsTxt = h("p", { class: "ajuda" });
  const atualizarTxt = () => {
    coordsTxt.textContent = wiz.local ? `Latitude ${wiz.local.lat.toFixed(6)} · Longitude ${wiz.local.lon.toFixed(6)}` : "Escolha o ponto no mapa";
  };
  let mapa = null, marcador = null;
  requestAnimationFrame(() => {
    const idArea = idAreaAtual();
    const c = centroInicial(idArea);
    const iniciar = (centro, zoom) => {
      mapa = criarMapa(mapaEl, centro, zoom);
      marcador = L.marker(centro, { draggable: true, icon: pinIcone("preto", "") });
      marcador.addTo(mapa);
            const ponto = (ll) => {
        if (longeDaFoto(mapa, ll.lat, ll.lng)) {
          toast(`O pino só pode ficar a até ${LIMITE_PINO_M} m de onde a foto foi tirada.`, "erro");
          marcador.setLatLng([wiz.local.lat, wiz.local.lon]);
          return;
        }
        wiz.local = { lat: ll.lat, lon: ll.lng }; salvarRascunhoRegistro(); atualizarTxt();
      };
      const ref = wiz.fotos.find((f) => f.lat != null);
      if (ref && (!wiz.local || longeDaFoto(mapa, wiz.local.lat, wiz.local.lon))) wiz.local = { lat: ref.lat, lon: ref.lon };
      if (!wiz.local) ponto(L.latLng(centro));
      marcador.setLatLng([wiz.local.lat, wiz.local.lon]);
      mapa.setView([wiz.local.lat, wiz.local.lon], Math.max(zoom, 16));
      marcador.on("dragend", () => ponto(marcador.getLatLng()));
      mapa.on("click", (e) => { marcador.setLatLng(e.latlng); ponto(e.latlng); });
      atualizarTxt();
    };
    if (wiz.local) { iniciar([wiz.local.lat, wiz.local.lon], 16); return; }
    lerGeolocalizacao(6000).then((g) => {
      if (g) iniciar([g.latitude, g.longitude], 17);
      else iniciar(c.centro, c.zoom);
    });
  });
  const usarGps = async () => {
    const g = await lerGeolocalizacao();
    if (!g) { toast("Não consegui sua localização. Escolha o ponto no mapa.", "erro"); return; }
    if (mapa && longeDaFoto(mapa, g.latitude, g.longitude)) { toast("Você está longe de onde a foto foi tirada.", "erro"); return; }
    wiz.local = { lat: g.latitude, lon: g.longitude };
    salvarRascunhoRegistro();
    if (mapa && marcador) { marcador.setLatLng([g.latitude, g.longitude]); mapa.setView([g.latitude, g.longitude], 17); }
    atualizarTxt();
  };
  return h("div", { class: "form", style: { gap: "18px" } },
    barraPassos(),
    h("h2", { style: { fontSize: "24px" } }, "Localização"),
    h("div", { class: "cartao", style: { padding: "14px" } },
      h("div", { class: "mapa-w" }, mapaEl),
      h("div", { class: "linha", style: { justifyContent: "space-between", marginTop: "12px" } },
        coordsTxt,
        h("button", { class: "btn btn-sec btn-peq", onclick: usarGps, html: ic("gps", 16) + "<span>Usar minha localização</span>" }))),
    botoesPasso({ voltar: () => irPasso(3), proximo: () => { if (!wiz.local) { toast("Escolha o local no mapa.", "erro"); return; } verificarProximas(); } }));
}

function passoConfirmar() {
  const tipo = tiposCache.find((t) => t.codigo === wiz.tipo) || { nome: wiz.tipo };
  const linhas = [
    ["Tipo", tipo.nome],
    wiz.categoria ? ["Categoria", ROTULO_CATEGORIA[wiz.categoria]] : null,
    tipo.usa_gravidade ? ["Gravidade", ROTULO_GRAV_FORM[wiz.gravidade]] : null,
    ["Descrição", wiz.descricao.trim() || "—"],
    ["Localização", wiz.local ? `${wiz.local.lat.toFixed(6)}, ${wiz.local.lon.toFixed(6)}` : "—"],
    ["Fotos", `${wiz.fotos.length} foto(s)`],
  ].filter(Boolean);
  const btnEnviar = h("button", { class: "btn btn-pri", disabled: wiz.enviando, onclick: () => enviarOcorrencia(false, btnEnviar) , html: "<span>Enviar ocorrência</span>" + ic("send", 18) });
  return h("div", { class: "form", style: { gap: "18px" } },
    barraPassos(),
    h("h2", { style: { fontSize: "24px" } }, "Confirmar"),
    h("div", { class: "grade g2", style: { alignItems: "start" } },
      h("div", { class: "cartao" },
        h("div", { class: "form", style: { gap: "12px" } }, linhas.map(([k, v]) => h("div", {}, h("div", { class: "muted", style: { fontSize: "13px" } }, k), h("b", {}, v))))),
      h("div", { class: "cartao" },
        h("h3", {}, "Fotos"),
        wiz.fotos.length ? h("div", { class: "fotos" }, wiz.fotos.map((f) => h("img", { class: "foto", src: f.url, alt: "", style: { objectFit: "cover", width: "100%", height: "100%" } }))) : h("p", { class: "muted" }, "Nenhuma foto. Volte à etapa Fotos para adicionar uma."))),
    h("div", { class: "linha", style: { justifyContent: "space-between", marginTop: "10px" } },
      h("button", { class: "btn btn-sec", onclick: () => irPasso(4), html: ic("arrow-left", 18) + "<span>Voltar</span>" }),
      btnEnviar));
}

async function enviarOcorrencia(criarMesmoAssim, btn) {
  if (wiz.enviando) return;
  if (!wiz.fotos.length) { toast("Adicione pelo menos uma foto do problema.", "erro"); irPasso(1); return; }
  wiz.enviando = true;
  if (btn) btn.disabled = true;
  const tipo = tiposCache.find((t) => t.codigo === wiz.tipo) || {};
  const corpo = {
    tipo: wiz.tipo,
    latitude: wiz.local.lat,
    longitude: wiz.local.lon,
    criar_mesmo_assim: criarMesmoAssim || wiz.ignorouAviso === true,
  };
  if (wiz.categoria) corpo.categoria = wiz.categoria;
  if (wiz.descricao.trim()) corpo.descricao = wiz.descricao.trim();
  if (tipo.usa_gravidade) corpo.gravidade = wiz.gravidade;
  try {
    const formFoto = (f) => {
      const fd = new FormData();
      fd.append("arquivo", f.arquivo, f.arquivo.name || "foto.jpg");
      fd.append("fonte", f.fonte);
      if (f.fonte === "camera") { fd.append("latitude", String(f.lat)); fd.append("longitude", String(f.lon)); }
      return fd;
    };
    // A primeira foto vai junto com os dados: se for recusada, nada é registrado.
    const primeira = formFoto(wiz.fotos[0]);
    primeira.append("dados", JSON.stringify(corpo));
    const o = await api("POST", "/ocorrencias/com-foto", { arquivo: primeira });
    const falhas = [];
    for (const f of wiz.fotos.slice(1)) {
      const fd = formFoto(f);
      try { await api("POST", `/ocorrencias/${o.id_ocorrencia}/fotos`, { arquivo: fd }); }
      catch (e) { falhas.push(e.message); }
    }
    wiz.enviando = false;
    const id = o.id_ocorrencia;
    await limparRascunhoRegistro();
    tiposCache = tiposCache && tiposCache.slice();
    cacheMiniatura.clear();
    const c = document.querySelector(".conteudo");
    c.replaceChildren(h("div", { class: "cartao", style: { textAlign: "center", padding: "36px 22px", maxWidth: "640px", margin: "0 auto", width: "100%" } },
      h("div", { class: "ico-redondo ico-verde", style: { width: "76px", height: "76px", margin: "0 auto 14px" }, html: ic("check", 40) }),
      h("h2", { style: { fontSize: "28px" } }, "Ocorrência registrada!"),
      h("p", { class: "muted", style: { margin: "8px 0 18px" } }, `Protocolo #${id}. Acompanhe o andamento pelo aplicativo.`),
      h("p", { style: { marginBottom: "18px" } }, o.mensagem_ia),
      falhas.length ? h("div", { class: "alerta-card", style: { textAlign: "left", marginBottom: "16px" } }, h("span", { html: ic("alert", 20) }), h("div", {}, h("b", {}, "Algumas fotos não foram enviadas:"), h("div", { class: "ajuda" }, falhas.join(" ")))) : null,
      h("div", { class: "linha", style: { justifyContent: "center" } },
        h("a", { class: "btn btn-pri", href: "#/ocorrencia/" + id, html: ic("pin", 18) + "<span>Acompanhar ocorrência</span>" }),
        h("a", { class: "btn btn-sec", href: "#/inicio", html: "<span>Voltar ao início</span>" }))));
    window.scrollTo({ top: 0 });
  } catch (e) {
    wiz.enviando = false;
    if (btn) btn.disabled = false;
    if (e.status === 409 && e.detalhe && e.detalhe.codigo === "ocorrencia_duplicada") {
      modal({
        titulo: "Ocorrência parecida por perto",
        corpo: h("div", { class: "form" },
          h("p", {}, e.message),
          h("div", { class: "lista" }, (e.detalhe.proximas || []).map((p) => h("div", { class: "item" },
            h("div", { class: "corpo" }, h("div", { class: "titulo" }, `#${p.id_ocorrencia}`), h("div", { class: "sub" }, `${p.distancia_m} m · ${ROTULO_STATUS[p.status] || p.status}`)))))),
        acoes: [
          { texto: "Voltar e ajustar", classe: "btn-sec" },
          { texto: "Registrar mesmo assim", classe: "btn-pri", onclick: () => enviarOcorrencia(true, btn) },
        ],
      });
    } else {
      toast(e.message, "erro");
    }
  }
}

rota("registrar", ["cidadao"], async () => {
  await restaurarRascunhoRegistro();
  if (!wiz.tipo && wiz.passo !== 1) wiz.passo = 1;
  return {
    titulo: "Registrar Ocorrência",
    sub: "Ajude a tornar nossa cidade mais segura e acessível!",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } }, await montarPasso()),
  };
}, { titulo: "Registrar Ocorrência" });

// ---------------------------------------------------------------- minhas ocorrências
rota("minhas", ["cidadao"], async () => {
  const filtro = { v: "todas" };
  const lista = h("div", { class: "lista" });
  const barra = h("div", { class: "filtros" });
  const paginaEl = h("div");
  let pag = { deslocamento: 0, limite: 12 };

  const desenhar = async () => {
    const r = await api("GET", "/ocorrencias/minhas", { query: { situacao: filtro.v, limite: pag.limite, deslocamento: pag.deslocamento } });
    const itens = r.itens;
    lista.replaceChildren(...(itens.length ? itens.map((o) => cartaoOcorrencia(o)) : [vazio("Nenhuma ocorrência nesta lista.", "list")]));
    paginaEl.replaceChildren(paginacao({ total: r.total, limite: pag.limite, deslocamento: pag.deslocamento, aoMudar: (d) => { pag.deslocamento = d; desenhar(); } }));
  };
  const opcoes = [["todas", "Todas"], ["analise", "Em análise"], ["atendimento", "Em atendimento"], ["resolvidas", "Resolvidas"], ["descartadas", "Descartadas"]];
  barra.append(...opcoes.map(([v, t]) => h("button", { class: "chip " + (filtro.v === v ? "ativo" : ""), onclick: () => { filtro.v = v; pag.deslocamento = 0; barra.querySelectorAll(".chip").forEach((c) => c.classList.toggle("ativo", c.dataset.v === v)); desenhar(); }, "data-v": v }, t)));
  await desenhar();
  return {
    titulo: "Minhas Ocorrências",
    sub: "Acompanhe cada solicitação registrada por você.",
    acoes: [h("a", { class: "btn btn-pri", href: "#/registrar", html: ic("plus", 18) + "<span>Nova ocorrência</span>" })],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } }, barra, lista, h("div", { class: "tabela-w", style: { background: "transparent", boxShadow: "none" } }, paginaEl)),
  };
}, { titulo: "Minhas Ocorrências" });

// ---------------------------------------------------------------- acompanhar uma ocorrência
rota("ocorrencia/:id", ["cidadao"], async (p) => {
  const id = Number(p.id);
  const o = await api("GET", `/ocorrencias/${id}`);
  const fotos = await api("GET", `/ocorrencias/${id}/fotos`).catch(() => []);
  const [rot, cor] = situacaoCidadao(o);
  const and = await api("GET", `/ocorrencias/${id}/andamento`).catch(() => ({}));
  const emAnalise = !o.verificada_em && o.status === "aberta";
  const passos = [
    { t: "Ocorrência registrada", d: o.criado_em, on: true, ok: true },
    { t: "Em análise", d: and.analisada_em, on: !!o.verificada_em || o.status !== "aberta", cur: emAnalise },
    { t: "Em atendimento", d: null, on: o.status !== "aberta", cur: o.status === "aberta" && !!o.verificada_em },
    { t: o.status === "descartada" ? "Descartada" : o.status === "duplicada" ? "Duplicada" : "Resolvida", d: and.encerrada_em, on: o.status === "resolvida" || o.status === "descartada" || o.status === "duplicada", ok: o.status === "resolvida" },
  ];
  const linhaTempo = h("div", { class: "linha-tempo" }, passos.map((s) => h("div", { class: "ev" },
    h("div", { class: "bola " + (s.ok ? "ok" : s.on || s.cur ? "on" : "") }),
    h("div", { class: "txt" }, h("b", {}, s.t), h("div", { class: "ajuda" }, s.d ? fmtData(s.d) : (s.cur ? "Em andamento" : s.on ? "" : "Aguardando")),
    ))));

  const imgs = await Promise.all(fotos.map(async (f) => { try { return await imagemUrl(f.url); } catch (e) { return null; } }));
  const galeria = h("div", { class: "fotos" }, imgs.map((u, i) => u ? h("button", { class: "foto", style: { border: 0, padding: 0, cursor: "pointer" }, onclick: () => modal({ titulo: `Foto ${i + 1}`, corpo: h("img", { src: u, class: "card-foto-ampliada", alt: "" }), acoes: [] }) }, h("img", { src: u, alt: "Foto da ocorrência" })) : null));
  const local = o.latitude && o.longitude ? h("div", { class: "mapa mapa-mini" }) : null;
  if (local) setTimeout(() => { const m = criarMapa(local, [o.latitude, o.longitude], 17); L.marker([o.latitude, o.longitude], { icon: pinIcone("amarelo", ic("pin", 16)) }).addTo(m); }, 0);

  const btnSinalizar = o.status === "aberta"
    ? h("button", { class: "btn btn-sec", onclick: () => abrirSinalizacao(o), html: ic("alert", 16) + "<span>Sinalizar</span>" })
    : null;
  const acoes = [];
  if (and.segundos_para_foto > 0 && fotos.length < LIMITE_FOTOS) {
    acoes.push(h("button", { class: "btn btn-pri", onclick: async () => {
      const cam = true;
      const arq = await escolherArquivo({ camera: cam });
      if (!arq) return;
      let lat = null, lon = null;
      const g = await lerGeolocalizacao();
      if (g) { lat = g.latitude; lon = g.longitude; }
      const fd = new FormData();
      fd.append("arquivo", arq, arq.name || "foto.jpg");
      fd.append("fonte", "camera");
      if (lat !== null) { fd.append("latitude", String(lat)); fd.append("longitude", String(lon)); }
      try { await api("POST", `/ocorrencias/${id}/fotos`, { arquivo: fd }); toast("Foto enviada."); renderRota(); }
      catch (e) { toast(e.message, "erro"); }
    }, html: ic("camera", 16) + "<span>Adicionar foto</span>" }));
    const botao = acoes[acoes.length - 1];
    setTimeout(() => botao.remove(), and.segundos_para_foto * 1000); // some quando o prazo acaba
  }
  if (and.pode_cancelar) {
    acoes.push(h("button", { class: "btn btn-sec", onclick: () => modal({
      titulo: `Cancelar a ocorrência #${id}?`,
      corpo: h("p", {}, "Ela ficará como descartada e não poderá ser reaberta por você."),
      acoes: [
        { texto: "Voltar", classe: "btn-sec" },
        { texto: "Sim, cancelar", classe: "btn-pri", onclick: async () => {
          try { await api("POST", `/ocorrencias/${id}/cancelar`); toast("Ocorrência cancelada."); cacheMiniatura.clear(); renderRota(); }
          catch (e) { toast(e.message, "erro"); }
        } },
      ],
    }), html: "<span>Cancelar ocorrência</span>" }));
  }

  return {
    titulo: `Ocorrência #${o.id_ocorrencia}`,
    sub: "Confira o status e o histórico da sua solicitação.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "grade g-tudo" },
        h("div", { class: "form", style: { gap: "18px" } },
          and.motivo ? h("div", { class: "cartao" }, h("h3", {}, o.status === "duplicada" ? "Por que foi marcada como duplicada" : "Motivo do descarte"), h("p", {}, and.motivo)) : null,
          h("div", { class: "cartao" },
            h("div", { class: "grade", style: { gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr)", gap: "18px", alignItems: "center" } },
              fotos[0] && imgs[0] ? h("img", { src: imgs[0], alt: "", style: { width: "100%", height: "220px", objectFit: "cover", borderRadius: "16px" } }) : h("div", { style: { height: "220px", borderRadius: "16px", background: "linear-gradient(135deg,#3a3a34,#1d1d1b)", display: "grid", placeItems: "center", color: "#f6c744" }, html: iconeTipo(o.tipo, 56) }),
              h("div", { class: "form", style: { gap: "10px" } },
                h("h2", { style: { fontSize: "34px" } }, `#${o.id_ocorrencia}`),
                h("div", { class: "linha" }, badge(rot, cor), badge(o.tipo === "acessibilidade" ? "Acessibilidade" : "Buraco", "preto"), btnSinalizar),
                h("div", { class: "linha", html: ic("pin", 16) + `<span>${o.latitude.toFixed(6)}, ${o.longitude.toFixed(6)}</span>` }),
                h("div", { class: "linha", html: ic("calendar", 16) + `<span>${fmtData(o.criado_em)}</span>` })))),
          h("div", { class: "cartao" },
            h("h3", {}, "Descrição do problema"),
            h("p", {}, o.descricao || (o.categoria ? ROTULO_CATEGORIA[o.categoria] : "Sem descrição adicional.")),
            o.categoria ? h("div", { style: { marginTop: "10px" } }, h("span", { class: "tag" }, ROTULO_CATEGORIA[o.categoria])) : null,
            o.gravidade ? h("div", { style: { marginTop: "10px" } }, badge("Gravidade: " + (ROTULO_GRAV[o.gravidade] ? ROTULO_GRAV[o.gravidade][0] : o.gravidade), ROTULO_GRAV[o.gravidade] ? ROTULO_GRAV[o.gravidade][1] : "cinza")) : null),
          h("div", { class: "grade g2" },
            h("div", { class: "cartao" }, h("h3", { html: ic("camera", 20) + "<span>Fotos enviadas</span>" }), fotos.length ? galeria : h("p", { class: "muted" }, "Nenhuma foto enviada.")),
            h("div", { class: "cartao" }, h("h3", { html: ic("pin", 20) + "<span>Localização</span>" }), local || h("p", { class: "muted" }, "Sem localização."))),
          acoes.length ? h("div", { class: "linha", style: { gap: "10px" } }, acoes) : null),
        h("div", { class: "cartao cartao-escuro", style: { alignSelf: "start" } },
          h("h3", { style: { color: "#fff" } }, "Status atual"),
          linhaTempo)),
    ),
    acoes: [h("a", { class: "btn btn-fan", href: "#/minhas", html: ic("arrow-left", 16) + "<span>Voltar</span>", style: { color: "#fff", borderColor: "#fff" } })],
  };
}, { titulo: "Acompanhar Ocorrência" });

function abrirSinalizacao(o) {
  const motivo = h("select", { class: "entrada" }, Object.entries(ROTULO_MOTIVO).map(([v, t]) => h("option", { value: v }, t)));
  const original = h("input", { class: "entrada", type: "number", min: 1, placeholder: "Número da ocorrência original" });
  const desc = h("textarea", { class: "entrada", maxlength: 500, placeholder: "Conte o que você observou (opcional)" });
  const erro = h("p", { class: "erro-campo" });
  const bloco = h("div", { class: "campo", hidden: true }, h("label", {}, "Ocorrência original"), original, h("span", { class: "ajuda" }, "Informe o número da ocorrência que já registra o mesmo problema."));
  motivo.addEventListener("change", () => { bloco.hidden = motivo.value !== "duplicidade"; });
  modal({
    titulo: `Sinalizar #${o.id_ocorrencia}`,
    corpo: h("div", { class: "form" }, campo("Motivo", motivo), bloco, campo("Descrição", desc), erro),
    acoes: [
      { texto: "Cancelar", classe: "btn-sec" },
      {
        texto: "Enviar aviso", classe: "btn-pri",
        onclick: async () => {
          const corpo = { motivo: motivo.value, descricao: desc.value.trim() || null };
          if (motivo.value === "duplicidade") {
            if (!original.value) { erro.textContent = "Informe o número da ocorrência original."; return false; }
            corpo.id_ocorrencia_original = Number(original.value);
          }
          try { await api("POST", `/ocorrencias/${o.id_ocorrencia}/sinalizacoes`, { corpo }); toast("Aviso enviado para a gestão da cidade."); }
          catch (e) { erro.textContent = e.message; return false; }
        },
      },
    ],
  });
}

// ---------------------------------------------------------------- mapa da cidade (cidadão)
rota("mapa", ["cidadao"], async () => {
  const tipo = { v: "" };
  const st = { v: "todas" };
  const periodo = { v: 30 };
  const info = h("div", { class: "muted", style: { fontSize: "13px" } });
  const resumo = h("div", { class: "cartao", style: { padding: "16px 18px" } });
  let mapaCtrl;
  const atualizarResumo = (lista) => {
    const cont = { buraco: 0, acessibilidade: 0, resolvida: 0 };
    lista.forEach((f) => { if (f.properties.status === "resolvida") cont.resolvida++; else if (f.properties.tipo === "acessibilidade") cont.acessibilidade++; else cont.buraco++; });
    resumo.replaceChildren(h("h3", {}, "Ocorrências no mapa"),
      h("div", { class: "legenda-lista" },
        h("div", { class: "l" }, h("i", { style: { background: "#d9453d" } }), "Buraco", h("b", {}, cont.buraco)),
        h("div", { class: "l" }, h("i", { style: { background: "#f6c744" } }), "Acessibilidade", h("b", {}, cont.acessibilidade)),
        h("div", { class: "l" }, h("i", { style: { background: "#3f9d4f" } }), "Resolvida", h("b", {}, cont.resolvida))));
  };
  const detalhe = h("div", { class: "cartao", style: { position: "sticky", top: "90px" } }, h("h3", {}, "Detalhes da Ocorrência"), h("p", { class: "muted" }, "Toque em um marcador no mapa para ver mais detalhes da ocorrência."));
  const filtroTipo = (v, rot) => h("button", { class: "chip " + (tipo.v === v ? "ativo" : ""), onclick: () => { tipo.v = v; mapaCtrl.atualizar(); mapaCtrl.recarregar(); document.querySelectorAll("[data-filtro-tipo]").forEach((c) => c.classList.toggle("ativo", c.dataset.filtroTipo === v)); }, "data-filtro-tipo": v, html: rot });
  const filtroSit = (v, rot) => h("button", { class: "chip " + (st.v === v ? "ativo" : ""), onclick: () => { st.v = v; mapaCtrl.atualizar(); document.querySelectorAll("[data-filtro-sit]").forEach((c) => c.classList.toggle("ativo", c.dataset.filtroSit === v)); }, "data-filtro-sit": v, html: rot });
  const selPeriodo = h("select", { class: "entrada", onchange: (e) => { periodo.v = Number(e.target.value); mapaCtrl.atualizar(); } },
    [[7, "Últimos 7 dias"], [30, "Últimos 30 dias"], [90, "Últimos 90 dias"], [0, "Todo o período"]].map(([v, t]) => h("option", { value: v, selected: v === 30 }, t)));
  const toggleCl = h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => mapaCtrl.alternarClusters(e.target.checked) }), "Mostrar concentração de relatos");
  const pertoDeMim = h("button", {
    class: "btn btn-sec",
    onclick: async () => {
      if (!navigator.geolocation) {
        toast("Este navegador não oferece acesso à localização.", "erro");
        return;
      }
      pertoDeMim.disabled = true;
      try {
        const posicao = await lerGeolocalizacao();
        if (!posicao) {
          toast("Não foi possível obter sua localização. Verifique a permissão do navegador e tente novamente.", "erro");
          return;
        }
        mapaCtrl.irPara(posicao);
      } catch (e) {
        toast(e.message, "erro");
      } finally {
        pertoDeMim.disabled = false;
      }
    },
    html: ic("pin", 16) + "<span>Perto de mim</span>",
  });

  mapaCtrl = mapaPainel({
    idArea: idAreaAtual(),
    verificacao: "verificadas",
    periodoDias: 30,
    filtroExtra: (f) => (!tipo.v || f.properties.tipo === tipo.v) && (st.v === "todas" || (st.v === "resolvida" ? f.properties.status === "resolvida" : f.properties.status !== "resolvida")),
    aoLegenda: atualizarResumo,
    aoClicar: async (f) => {
      const p = f.properties;
      const img = await miniaturaDe(p.id_ocorrencia);
      detalhe.replaceChildren(
        h("h3", {}, "Detalhes da Ocorrência"),
        img ? h("img", { src: img, alt: "", style: { width: "100%", height: "160px", objectFit: "cover", borderRadius: "14px" } }) : null,
        h("h2", { style: { fontSize: "28px", marginTop: "12px" } }, `#${p.id_ocorrencia}`),
        h("div", { class: "linha", style: { margin: "6px 0" } }, badge(...situacaoCidadao({ status: p.status, verificada_em: "x" })), badge(p.tipo === "acessibilidade" ? "Acessibilidade" : "Buraco", "preto")),
        h("div", { class: "muted" }, `Registrada em ${fmtData(p.criado_em)}`),
        h("a", { class: "btn btn-pri btn-bloco", href: "#/ocorrencia/" + p.id_ocorrencia, style: { marginTop: "14px" }, html: ic("pin", 18) + "<span>Ver detalhes</span>" }));
    },
  });
  info.textContent = "Dados das ocorrências verificadas pela IA ou pela gestão.";

  return {
    titulo: "Mapa da Cidade",
    sub: "Visualize as ocorrências registradas em seu município.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" },
        h("span", { class: "tag" }, "Tipo"),
        filtroTipo("", "Todos"), filtroTipo("buraco", ic("alert", 14) + "<span>Buracos</span>"), filtroTipo("acessibilidade", ic("wheelchair", 14) + "<span>Acessibilidade</span>"),
        h("span", { style: { width: "12px" } }),
        filtroSit("todas", "Todas"), filtroSit("resolvida", ic("check", 14) + "<span>Resolvidas</span>"), filtroSit("aberta", "Abertas"),
        h("span", { style: { flex: 1 } }),
        selPeriodo),
      h("div", { class: "grade g-tudo", style: { alignItems: "start" } },
        h("div", { class: "form", style: { gap: "10px" } },
          mapaCtrl.el,
          h("div", { class: "linha mapa-acoes", style: { justifyContent: "space-between" } }, toggleCl, info, pertoDeMim)),
        h("div", { class: "form", style: { gap: "16px" } }, resumo, detalhe)),
    ),
  };
}, { titulo: "Mapa da Cidade" });

// ---------------------------------------------------------------- notificações
function atualizarIndicadorNotificacoes(total) {
  if (typeof atualizarPontoSino === "function") {
    atualizarPontoSino(total);
    return;
  }
  if (typeof estado !== "undefined") estado.notificacoesNaoLidas = total;
  const ponto = document.querySelector(".sino .ponto");
  if (!ponto) return;
  ponto.textContent = total > 99 ? "99+" : String(total);
  ponto.hidden = total < 1;
  const sino = ponto.closest(".sino");
  if (sino) sino.setAttribute("aria-label", total ? `Notificações, ${total} não lidas` : "Notificações");
}

rota("notificacoes", ["cidadao"], async () => {
  const [avisosApi, minhas] = await Promise.all([
    api("GET", "/notificacoes", { query: { limite: 100 } }),
    api("GET", "/ocorrencias/minhas", { query: { limite: 100 } }),
  ]);
  const eventosApi = avisosApi.itens.map((n) => ({
    tipo: n.status_novo === "resolvida" ? "confirmacao" : n.status_novo === "aberta" ? "atualizacao" : "aviso",
    t: n.status_novo === "aberta" ? "Ocorrência reaberta" : `Ocorrência ${ROTULO_STATUS[n.status_novo] || n.status_novo.toLowerCase()}`,
    d: n.mensagem,
    data: n.criado_em,
    icone: n.status_novo === "resolvida" ? "check" : n.status_novo === "aberta" ? "refresh" : "info",
    cor: n.status_novo === "resolvida" ? "verde" : n.status_novo === "aberta" ? "amarelo" : "azul",
    avisoApi: n,
  }));
  const statusApi = new Set(avisosApi.itens.map((n) => `${n.id_ocorrencia}:${n.status_novo}`));
  const eventosDerivados = [];
  minhas.itens.forEach((o) => {
    eventosDerivados.push({ tipo: "confirmacao", t: "Ocorrência registrada com sucesso!", d: `Sua solicitação #${o.id_ocorrencia} foi registrada.`, data: o.criado_em, icone: "check", cor: "verde" });
    if (o.verificada_em) eventosDerivados.push({ tipo: "atualizacao", t: "Atualização de status", d: `Sua ocorrência #${o.id_ocorrencia} entrou em atendimento.`, data: o.verificada_em, icone: "refresh", cor: "amarelo" });
    if (o.status === "resolvida" && !statusApi.has(`${o.id_ocorrencia}:resolvida`)) eventosDerivados.push({ tipo: "confirmacao", t: "Ocorrência resolvida", d: `Sua solicitação #${o.id_ocorrencia} foi resolvida. Obrigado por contribuir!`, data: null, icone: "check", cor: "verde" });
    if (o.status === "descartada" && !statusApi.has(`${o.id_ocorrencia}:descartada`)) eventosDerivados.push({ tipo: "aviso", t: "Ocorrência descartada", d: `Sua solicitação #${o.id_ocorrencia} foi descartada pela gestão.`, data: null, icone: "info", cor: "azul" });
    if (o.status === "duplicada" && !statusApi.has(`${o.id_ocorrencia}:duplicada`)) eventosDerivados.push({ tipo: "aviso", t: "Ocorrência duplicada", d: `Sua solicitação #${o.id_ocorrencia} foi unida a outra ocorrência.`, data: null, icone: "info", cor: "azul" });
  });
  const eventos = [...eventosApi, ...eventosDerivados].sort((a, b) => new Date(b.data || 0) - new Date(a.data || 0));
  let naoLidas = avisosApi.nao_lidas;
  atualizarIndicadorNotificacoes(naoLidas);
  const filtro = { v: "todas" };
  const lista = h("div", { class: "lista" });
  const marcarTodas = h("button", {
    class: "btn btn-sec",
    hidden: naoLidas === 0,
    onclick: async () => {
      marcarTodas.disabled = true;
      try {
        await api("POST", "/notificacoes/lidas");
        eventosApi.forEach((e) => { e.avisoApi.lida_em = e.avisoApi.lida_em || new Date().toISOString(); });
        naoLidas = 0;
        marcarTodas.hidden = true;
        atualizarIndicadorNotificacoes(0);
        pintar();
      } catch (e) {
        toast(e.message, "erro");
      } finally {
        marcarTodas.disabled = false;
      }
    },
    html: ic("check", 16) + "<span>Marcar todas como lidas</span>",
  });
  const pintar = () => {
    const sel = eventos.filter((e) => filtro.v === "todas" || (filtro.v === "confirmacoes" && e.tipo === "confirmacao") || (filtro.v === "atualizacoes" && e.tipo === "atualizacao") || (filtro.v === "avisos" && e.tipo === "aviso"));
    lista.replaceChildren(...(sel.length ? sel.map((e) => h("div", { class: "item", style: { cursor: "default", opacity: e.avisoApi && e.avisoApi.lida_em ? 0.72 : 1 } },
      h("div", { class: "ico-redondo ico-" + e.cor, html: ic(e.icone, 22) }),
      h("div", { class: "corpo" }, h("div", { class: "titulo" }, e.t), h("div", { class: "sub" }, e.d), e.data ? h("div", { class: "sub", html: ic("calendar", 13) + `<span> ${fmtData(e.data)}</span>` }) : null),
      h("span", { class: "tag", style: { alignSelf: "flex-start" } }, e.tipo === "confirmacao" ? "Confirmação" : e.tipo === "atualizacao" ? "Atualização" : "Aviso"),
      e.avisoApi && !e.avisoApi.lida_em ? h("button", {
        class: "btn btn-sec btn-peq",
        onclick: async () => {
          try {
            const lida = await api("POST", `/notificacoes/${e.avisoApi.id_notificacao}/lida`);
            e.avisoApi.lida_em = lida.lida_em;
            naoLidas = Math.max(0, naoLidas - 1);
            marcarTodas.hidden = naoLidas === 0;
            atualizarIndicadorNotificacoes(naoLidas);
            pintar();
          } catch (x) { toast(x.message, "erro"); }
        },
        html: "<span>Marcar lida</span>",
      }) : null)) : [vazio("Nenhuma notificação por enquanto.", "bell")]));
    document.querySelectorAll("[data-filtro-not]").forEach((c) => c.classList.toggle("ativo", c.dataset.filtroNot === filtro.v));
  };
  const chips = [["todas", "Todas", eventos.length], ["confirmacoes", "Confirmações", eventos.filter((e) => e.tipo === "confirmacao").length], ["atualizacoes", "Atualizações", eventos.filter((e) => e.tipo === "atualizacao").length], ["avisos", "Avisos", eventos.filter((e) => e.tipo === "aviso").length]];
  pintar();
  return {
    titulo: "Notificações",
    sub: "Acompanhe as atualizações das suas solicitações.",
    acoes: [marcarTodas],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" }, chips.map(([v, t, n]) => h("button", { class: "chip", "data-filtro-not": v, onclick: () => { filtro.v = v; pintar(); } }, `${t} (${n})`))),
      lista,
      h("p", { class: "ajuda" }, "Avisos da gestão ficam salvos na sua conta; atualizações de andamento também aparecem aqui.")),
  };
}, { titulo: "Notificações" });

// ---------------------------------------------------------------- visual do cidadão
// Carrega o cidadao.css e marca as telas do cidadão, sem alterar o index.html nem o app.js.
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "css/cidadao.css";
  document.head.append(css);

  const raiz = document.getElementById("app");
  new MutationObserver(() => {
    const shell = raiz.querySelector(":scope > .shell");
    if (!shell || sessao.papel !== "cidadao") return; // telas de acesso não têm .shell
    const pagina = location.hash.replace(/^#\/?/, "").split(/[\/?]/)[0] || "inicio";
    shell.classList.add("c-app", "c-" + pagina);
  }).observe(raiz, { childList: true });
})();

// ---------------------------------------------------------------- complementos do visual do cidadão
(() => {
  const raiz = document.getElementById("app");
  const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

  // endereço a partir das coordenadas (OpenStreetMap), guardado no navegador
  async function endereco(el, lat, lon) {
    const chave = `pavimentai.end.v2.${lat},${lon}`;
    let texto = ler(chave);
    if (!texto) {
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=pt-BR&lat=${lat}&lon=${lon}`);
        if (!r.ok) throw new Error(`Consulta de endereço retornou HTTP ${r.status}.`);
        const dados = await r.json();
        const a = dados.address || {};
        texto = dados.display_name || [
          [a.road || a.residential || a.pedestrian, a.house_number].filter(Boolean).join(", "),
          a.suburb || a.neighbourhood || a.quarter,
          a.city || a.town || a.village || a.municipality,
          a.state,
          a.postcode && `CEP ${a.postcode}`,
          a.country,
        ].filter(Boolean).join(", ");
        if (texto) gravar(chave, texto);
      } catch (e) {
        console.warn("Não foi possível obter o endereço da ocorrência.", e);
        return;
      }
    }
    if (texto) { el.textContent = texto; el.title = "Endereço aproximado © OpenStreetMap"; }
  }

  async function pintarFoto(av) {
    const id = sessao.usuario.id_midia_perfil;
    if (!id || av.dataset.foto === String(id)) return;
    av.dataset.foto = String(id);
    try {
      const url = await imagemUrl(`/auth/me/foto?v=${id}`);
      av.textContent = "";
      av.style.background = `url(${url}) center/cover`;
    } catch (e) { /* mantém as iniciais */ }
  }

  function botaoFoto(av) {
    const input = h("input", { type: "file", accept: "image/*", class: "sr", onchange: async (e) => {
      const arq = e.target.files[0];
      if (!arq) return;
      const fd = new FormData();
      fd.append("arquivo", arq, arq.name || "perfil.jpg");
      try {
        sessao.usuario = await api("PUT", "/auth/me/foto", { arquivo: fd });
        toast("Foto de perfil salva.");
        renderRota();
      } catch (x) { toast(x.message, "erro"); }
    } });
    av.after(h("label", { class: "c-camera", title: "Trocar foto", html: ic("camera", 18) }, input));
  }

  function paginar(lista) {
    const itens = [...lista.querySelectorAll(":scope > .item")];
    if (!itens.length || itens.every((i) => i.dataset.pg)) return;
    itens.forEach((i) => { i.dataset.pg = "1"; });
    lista.parentElement.querySelector(".c-paginas")?.remove();
    const total = Math.ceil(itens.length / 4);
    if (total < 2) return;
    const nav = h("nav", { class: "c-paginas", "aria-label": "Páginas" });
    const ir = (p) => {
      itens.forEach((it, i) => { it.hidden = Math.floor(i / 4) !== p; });
      nav.replaceChildren(...Array.from({ length: total }, (_, n) =>
        h("button", { class: "chip" + (n === p ? " ativo" : ""), type: "button", onclick: () => ir(n) }, String(n + 1))));
    };
    ir(0);
    lista.after(nav);
  }

  new MutationObserver(() => {
    const shell = raiz.querySelector(":scope > .shell.c-app");
    if (!shell) return;

    const cidade = shell.querySelector(".topo .cidade");
    if (cidade && !cidade.querySelector("img") && /Ribeirão Pires/i.test(cidade.textContent)) {
      cidade.prepend(h("img", { src: "img/lp/brasao.jpg", alt: "", class: "c-brasao" }));
    }
    shell.querySelectorAll(".topo .avatar").forEach(pintarFoto);

    shell.querySelectorAll('input[name="tipo"]').forEach((i) => {
      const capa = i.nextElementSibling;
      if (!capa || capa.dataset.capa || !["buraco", "acessibilidade"].includes(i.value)) return;
      capa.dataset.capa = "1";
      capa.style.background = `url(img/lp/tipo-${i.value}.jpg) center/cover`;
      capa.replaceChildren();
    });

    if (shell.classList.contains("c-ocorrencia")) {
      shell.querySelectorAll(".conteudo .linha > span").forEach((s) => {
        const m = !s.dataset.end && s.textContent.match(/^(-?\d+\.\d+), (-?\d+\.\d+)$/);
        if (m) { s.dataset.end = "1"; endereco(s, m[1], m[2]); }
      });
    }

    if (shell.classList.contains("c-perfil")) {
      const av = shell.querySelector(".conteudo .avatar");
      if (av && !av.dataset.botao) { av.dataset.botao = "1"; pintarFoto(av); botaoFoto(av); }
    }

    const lista = shell.classList.contains("c-notificacoes") && shell.querySelector(".conteudo .lista");
    if (lista) paginar(lista);

    // no celular, os filtros do mapa abrem em um painel na parte de baixo
    const filtros = shell.classList.contains("c-mapa") && shell.querySelector(".conteudo .filtros");
    if (filtros && !filtros.dataset.painel) {
      filtros.dataset.painel = "1";
      const alternar = () => filtros.classList.toggle("aberto");
      filtros.before(h("button", { class: "btn btn-pri c-filtrar", type: "button", onclick: alternar, html: ic("layers", 18) + "<span>Filtros</span>" }));
      filtros.append(h("button", { class: "btn btn-sec c-fechar", type: "button", onclick: alternar }, "Fechar"));
    }
  }).observe(raiz, { childList: true, subtree: true });
})();