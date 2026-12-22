// Utilidades compartilhadas: API, sessão, componentes e mapa.
const API = (window.PAVIMENTAI_API || "").replace(/\/$/, "");
const LIMITE_FOTOS = 5;          // igual ao limite da API
const ALTURA_DESCRICAO = 500;    // limite exibido na tela (a API aceita até 1000)

// ---------------------------------------------------------------- sessão
const sessao = {
  tokens: null,
  usuario: null,
  carregar() {
    try { this.tokens = JSON.parse(localStorage.getItem("pavimentai.tokens")); } catch (e) { this.tokens = null; }
  },
  salvarTokens(t) {
    this.tokens = t;
    try { localStorage.setItem("pavimentai.tokens", JSON.stringify(t)); } catch (e) { /* navegador sem armazenamento */ }
  },
  sair() {
    this.tokens = null;
    this.usuario = null;
    try { localStorage.removeItem("pavimentai.tokens"); } catch (e) { /* ignora */ }
  },
  get papel() { return this.usuario && this.usuario.papel; },
  get logada() { return !!(this.tokens && this.usuario); },
};

// ---------------------------------------------------------------- API
class ErroApi extends Error {
  constructor(status, mensagem, detalhe) {
    super(mensagem);
    this.status = status;
    this.detalhe = detalhe;
  }
}

function textoErro(d, status) {
  if (status === 0) return "Sem conexão com o servidor. Verifique a internet.";
  if (status >= 500) return "Erro no servidor. Tente novamente em instantes.";
  if (!d) return "Algo deu errado. Tente novamente.";
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return "Confira os dados informados.";
  if (d.mensagem) return d.mensagem;
  return "Algo deu errado. Tente novamente.";
}

function montarQuery(query) {
  if (!query) return "";
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => qs.append(k, x));
    else qs.append(k, v);
  }
  const s = qs.toString();
  return s ? "?" + s : "";
}

async function api(metodo, caminho, opcoes = {}) {
  const { corpo, formulario, arquivo, query, semAuth, _tentou } = opcoes;
  const url = API + caminho + montarQuery(query);
  const headers = {};
  if (!semAuth && sessao.tokens) headers.Authorization = "Bearer " + sessao.tokens.access;
  let body;
  if (formulario) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(formulario);
  } else if (arquivo) {
    body = arquivo; // FormData: o navegador define o Content-Type
  } else if (corpo !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(corpo);
  }

  let r;
  try {
    r = await fetch(url, { method: metodo, headers, body });
  } catch (e) {
    throw new ErroApi(0, textoErro(null, 0));
  }

  // Access token expirou: troca pelo refresh token uma vez e repete a chamada
  if (r.status === 401 && !semAuth && !_tentou && sessao.tokens && sessao.tokens.refresh) {
    try {
      const novo = await api("POST", "/auth/refresh", { corpo: { refresh_token: sessao.tokens.refresh }, semAuth: true });
      sessao.salvarTokens({ access: novo.access_token, refresh: novo.refresh_token });
    } catch (e) {
      sessao.sair();
      location.hash = "#/entrar";
      throw new ErroApi(401, "Sua sessão expirou. Entre novamente.");
    }
    return api(metodo, caminho, { ...opcoes, _tentou: true });
  }

  if (r.status === 204) return null;
  const texto = await r.text();
  let dados = null;
  try { dados = texto ? JSON.parse(texto) : null; } catch (e) { dados = texto; }
  if (!r.ok) {
    const detalhe = dados && dados.detail !== undefined ? dados.detail : dados;
    throw new ErroApi(r.status, textoErro(detalhe, r.status), detalhe);
  }
  return dados;
}

const cacheImagens = new Map();
async function imagemUrl(caminho) {
  if (cacheImagens.has(caminho)) return cacheImagens.get(caminho);
  const headers = sessao.tokens ? { Authorization: "Bearer " + sessao.tokens.access } : {};
  const r = await fetch(API + caminho, { headers });
  if (!r.ok) throw new ErroApi(r.status, "Foto indisponível");
  const url = URL.createObjectURL(await r.blob());
  cacheImagens.set(caminho, url);
  return url;
}

// ---------------------------------------------------------------- DOM
const SVG_NS = "http://www.w3.org/2000/svg";
const TAGS_SVG = new Set(["svg", "circle", "path", "line", "polyline", "polygon", "rect", "g", "text", "ellipse"]);
function h(tag, props, ...filhos) {
  const n = TAGS_SVG.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v; // somente conteúdo fixo do próprio sistema
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(n.style, v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return n;
}

function toast(msg, tipo = "ok") {
  const t = h("div", { class: "toast toast-" + tipo, role: "status" }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add("sai"), 3000);
  setTimeout(() => t.remove(), 3500);
}

function modal({ titulo, corpo, acoes = [] }) {
  let fundo;
  const fechar = () => fundo.remove();
  fundo = h("div", { class: "modal-fundo", onclick: (e) => { if (e.target === fundo) fechar(); } },
    h("div", { class: "modal", role: "dialog", "aria-modal": "true" },
      h("div", { class: "modal-topo" },
        h("h3", {}, titulo),
        h("button", { class: "icone-btn", "aria-label": "Fechar", onclick: fechar, html: ic("x") })),
      h("div", { class: "modal-corpo" }, corpo),
      h("div", { class: "modal-acoes" }, acoes.map((a) => h("button", {
        class: "btn " + (a.classe || "btn-sec"),
        onclick: async () => {
          const r = await a.onclick?.();
          if (r !== false) fechar();
        },
      }, a.texto)))));
  document.body.append(fundo);
  return { fechar };
}

function confirmar(texto, { titulo = "Confirmar", ok = "Confirmar", perigo = false } = {}) {
  return new Promise((resolve) => {
    modal({
      titulo,
      corpo: h("p", {}, texto),
      acoes: [
        { texto: "Cancelar", classe: "btn-sec", onclick: () => resolve(false) },
        { texto: ok, classe: perigo ? "btn-perigo" : "btn-pri", onclick: () => resolve(true) },
      ],
    });
  });
}

const carregando = (txt = "Carregando…") => h("div", { class: "carregando" }, h("div", { class: "spin" }), txt);
const vazio = (txt, icone = "info") => h("div", { class: "vazio" }, h("span", { html: ic(icone, 36) }), h("p", {}, txt));
const badge = (txt, cor = "cinza") => h("span", { class: "badge badge-" + cor }, txt);

function erroTela(e) {
  return h("div", { class: "cartao" },
    h("div", { class: "linha" }, h("span", { html: ic("alert", 22) }), h("b", {}, e.message || "Não foi possível carregar.")));
}

function paginacao({ total, limite, deslocamento, aoMudar }) {
  const pag = Math.floor(deslocamento / limite) + 1;
  const paginas = Math.max(1, Math.ceil(total / limite));
  if (paginas <= 1) return h("div", { class: "pag-info" }, `${total} registro(s)`);
  return h("div", { class: "paginacao" },
    h("span", { class: "muted" }, `Mostrando ${deslocamento + 1}–${Math.min(total, deslocamento + limite)} de ${total}`),
    h("div", { class: "pag-botoes" },
      h("button", { class: "pag-btn", disabled: pag <= 1, "aria-label": "Página anterior", onclick: () => aoMudar((pag - 2) * limite), html: ic("arrow-left", 16) }),
      h("span", { class: "pag-atual" }, `${pag} / ${paginas}`),
      h("button", { class: "pag-btn", disabled: pag >= paginas, "aria-label": "Próxima página", onclick: () => aoMudar(pag * limite), html: ic("arrow-right", 16) })));
}

// ---------------------------------------------------------------- formatação e rótulos
function fmtData(iso, soData = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  const opc = soData
    ? { day: "2-digit", month: "2-digit", year: "numeric" }
    : { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" };
  return d.toLocaleString("pt-BR", opc).replace(", ", " • ");
}
const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");
const fmtPct = (n) => Math.round(Number(n || 0)) + "%";
const soDigitos = (s) => String(s || "").replace(/\D/g, "");

const ROTULO_CATEGORIA = {
  calcada_danificada: "Calçada danificada",
  ausencia_rampa: "Ausência de rampa",
  piso_tatil: "Piso tátil danificado ou inexistente",
  travessia: "Travessia prejudicada",
  obstaculo: "Obstáculo na circulação",
  outro: "Outro",
};
const ROTULO_GRAV_FORM = { leve: "Leve", moderado: "Moderado", grave: "Grave" };
const ROTULO_GRAV = { leve: ["Baixa", "verde"], moderado: ["Média", "amarelo"], grave: ["Alta", "vermelho"] };
const ROTULO_STATUS = { aberta: "Aberta", resolvida: "Resolvida", descartada: "Descartada", duplicada: "Duplicada" };
const ROTULO_VERIFICACAO = {
  confirmada_ia: ["Confirmada pela IA", "verde"],
  aprovada_gestor: ["Aprovada pela gestão", "verde"],
  em_triagem: ["Em triagem", "amarelo"],
  sem_foto: ["Aguardando foto", "cinza"],
  sem_ia: ["Sem verificação por IA", "cinza"],
  recusada_gestor: ["Recusada", "vermelho"],
};
const ROTULO_MOTIVO = {
  duplicidade: "Duplicidade",
  localizacao_incorreta: "Localização incorreta",
  informacao_incorreta: "Informação incorreta",
  nao_e_um_problema: "Não é um problema",
  outro: "Outro",
};
const ROTULO_PAPEL = { cidadao: "Cidadão", gestor: "Gestor", admin: "Administrador" };

// situação do ponto de vista do cidadão
function situacaoCidadao(o) {
  if (o.status === "resolvida") return ["Resolvida", "verde"];
  if (o.status === "descartada") return ["Descartada", "cinza"];
  if (o.status === "duplicada") return ["Duplicada", "cinza"];
  if (!o.verificada_em) return ["Em análise", "amarelo"];
  return ["Em atendimento", "azul"];
}
function situacaoGestao(o) {
  if (o.status === "aberta") return ["Aberta", "amarelo"];
  return [ROTULO_STATUS[o.status] || o.status, o.status === "resolvida" ? "verde" : "cinza"];
}

// ---------------------------------------------------------------- ícones (traço, como as referências)
const ICONES = {
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  plus: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  list: '<line x1="9" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="9" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  "arrow-left": '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  "arrow-right": '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  down: '<polyline points="6 9 12 15 18 9"/>',
  right: '<polyline points="9 18 15 12 9 6"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  wheelchair: '<circle cx="11" cy="4" r="2"/><path d="M8 20l3-6h4l2 4M9 9h5l1 5h3M7 14a5 5 0 1 0 6 6"/>',
  map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  fullscreen: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
  gps: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/>',
};
function ic(nome, tamanho = 20) {
  const p = ICONES[nome] || ICONES.info;
  return `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// ícone do tipo (buraco ou acessibilidade), como nas referências
function iconeTipo(codigo, tamanho = 18) {
  return ic(codigo === "acessibilidade" ? "wheelchair" : "alert", tamanho);
}
function nomeTipo(codigo, lista) {
  const t = (lista || []).find((x) => x.codigo === codigo);
  return t ? t.nome : (codigo === "buraco" ? "Buraco" : codigo === "acessibilidade" ? "Acessibilidade" : codigo);
}

// ---------------------------------------------------------------- mapa (Leaflet + OpenStreetMap)
function criarMapa(elemento, centro, zoom = 15) {
  const m = L.map(elemento, { zoomControl: false, attributionControl: true }).setView(centro, zoom);
  L.control.zoom({ position: "topleft" }).addTo(m);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap",
  }).addTo(m);
  return m;
}
function pinIcone(cor, icone) {
  return L.divIcon({
    className: "pin-wrap",
    html: `<div class="pin pin-${cor}">${icone}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 32],
  });
}
// cor do pino conforme o tipo e o estado (vermelho = buraco; amarelo = acessibilidade; verde = resolvida)
function corPin(f) {
  const p = f.properties;
  if (p.status === "resolvida") return ["verde", ic("check", 16)];
  if (p.tipo === "acessibilidade") return ["amarelo", ic("wheelchair", 16)];
  return ["vermelho", ic("alert", 16)];
}
function centroDaArea(feature) {
  // bbox do contorno da cidade (GeoJSON) -> centro [lat, lon]
  const pontos = [];
  const varrer = (c) => {
    if (typeof c[0] === "number") pontos.push(c);
    else c.forEach(varrer);
  };
  varrer(feature.geometry.coordinates);
  const lons = pontos.map((p) => p[0]);
  const lats = pontos.map((p) => p[1]);
  return [
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lons) + Math.max(...lons)) / 2,
  ];
}

// limites do mapa atual, cortados para o limite de 10 graus da API
function limitesMapa(m) {
  const b = m.getBounds();
  const lat_min = Math.max(-90, b.getSouth()), lat_max = Math.min(90, b.getNorth());
  const lon_min = Math.max(-180, b.getWest()), lon_max = Math.min(180, b.getEast());
  return { lat_min, lat_max, lon_min, lon_max };
}

// garante uma ordem de tipo e categoria exibível
const ORDEM = { buraco: 1, acessibilidade: 2 };

// ---------------------------------------------------------------- imagens (câmera e galeria)
function lerGeolocalizacao(timeout = 12000) {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, precisao: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout, maximumAge: 0 }
    );
  });
}

// Abre a câmera (ou a galeria) e devolve o arquivo escolhido
function escolherArquivo({ camera }) {
  return new Promise((resolve) => {
    const inp = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/*", class: "sr" });
    if (camera) inp.setAttribute("capture", "environment");
    inp.addEventListener("change", () => resolve(inp.files && inp.files[0] ? inp.files[0] : null));
    inp.addEventListener("cancel", () => resolve(null));
    document.body.append(inp);
    inp.click();
    setTimeout(() => inp.remove(), 60000);
  });
}

// ---------------------------------------------------------------- utilidades diversas
function esperar(ms) { return new Promise((r) => setTimeout(r, ms)); }
function debounce(fn, ms = 350) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
function hoje() {
  const d = new Date();
  return d;
}
function diasAtras(n) {
  return new Date(Date.now() - n * 86400000);
}
