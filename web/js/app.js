// Roteador, casca do aplicativo, telas de acesso e perfil.
const ROTAS = [];
const ROTAS_ACESSO = ["entrar", "cadastro", "verificar", "esqueci", "redefinir"];
const estado = {
  areas: [],        // áreas públicas (/areas) com o contorno de cada cidade
  adminAreas: [],   // todas as cidades, para o admin (/admin/areas)
  tipos: [],        // tipos ativos, para exibir nomes e filtros em toda a plataforma
  idArea: null,     // cidade escolhida pelo admin no topo
  emailPendente: "",
  versao: 0,
  notificacoesNaoLidas: 0,
  notificacoesTimer: null,
  notificacoesVisibilidade: null,
  notificacoesConsultando: false,
};

function atualizarPontoSino(total = estado.notificacoesNaoLidas) {
  estado.notificacoesNaoLidas = total;
  const ponto = document.querySelector(".sino .ponto");
  if (!ponto) return;
  ponto.textContent = total > 99 ? "99+" : String(total);
  ponto.hidden = total < 1;
  const sino = ponto.closest(".sino");
  if (sino) sino.setAttribute("aria-label", total ? `Notificações, ${total} não lidas` : "Notificações");
}

function notificacoesDoNavegadorAtivas() {
  try { return localStorage.getItem("pavimentai.notif") === "1"; }
  catch (e) {
    console.error("Não foi possível ler a preferência de notificações.", e);
    return false;
  }
}

function chaveUltimaNotificacao() {
  const id = sessao.usuario && sessao.usuario.id_usuario;
  return id ? `pavimentai.notif.ultima.${id}` : "pavimentai.notif.ultima";
}

async function sincronizarSino(avisarNovas = true) {
  if (!sessao.logada || sessao.papel !== "cidadao" || estado.notificacoesConsultando) return;
  estado.notificacoesConsultando = true;
  try {
    const pagina = await api("GET", "/notificacoes", { query: { limite: 1 } });
    atualizarPontoSino(pagina.nao_lidas);
    const ultima = pagina.itens[0];
    const chave = chaveUltimaNotificacao();
    const salvo = localStorage.getItem(chave);
    if (!ultima) {
      if (salvo === null) localStorage.setItem(chave, "0");
      return;
    }
    if (salvo === null) {
      localStorage.setItem(chave, String(ultima.id_notificacao));
      return;
    }
    if (ultima.id_notificacao <= Number(salvo)) return;

    if (avisarNovas && notificacoesDoNavegadorAtivas() &&
        typeof window.Notification !== "undefined" && Notification.permission === "granted") {
      const aviso = new Notification("PavimentAI", {
        body: ultima.mensagem,
        tag: `pavimentai-${ultima.id_notificacao}`,
      });
      aviso.onclick = () => {
        window.focus();
        location.hash = `#/ocorrencia/${ultima.id_ocorrencia}`;
        aviso.close();
      };
    }
    localStorage.setItem(chave, String(ultima.id_notificacao));
  } catch (e) {
    if (e.status === 401) {
      pararMonitorNotificacoes();
      return;
    }
    console.error("Não foi possível atualizar as notificações.", e);
  } finally {
    estado.notificacoesConsultando = false;
  }
}

function iniciarMonitorNotificacoes() {
  if (!sessao.logada || sessao.papel !== "cidadao") return;
  sincronizarSino(false);
  if (!estado.notificacoesTimer) {
    estado.notificacoesTimer = window.setInterval(() => sincronizarSino(), 60000);
  }
  if (!estado.notificacoesVisibilidade) {
    estado.notificacoesVisibilidade = () => {
      if (document.visibilityState === "visible") sincronizarSino();
    };
    document.addEventListener("visibilitychange", estado.notificacoesVisibilidade);
  }
}

function pararMonitorNotificacoes() {
  if (estado.notificacoesTimer) window.clearInterval(estado.notificacoesTimer);
  if (estado.notificacoesVisibilidade) {
    document.removeEventListener("visibilitychange", estado.notificacoesVisibilidade);
  }
  estado.notificacoesTimer = null;
  estado.notificacoesVisibilidade = null;
}

const NAV = {
  cidadao: [
    { r: "inicio", n: "Início", i: "home" },
    { r: "registrar", n: "Registrar Ocorrência", i: "plus" },
    { r: "minhas", n: "Minhas Ocorrências", i: "list" },
    { r: "mapa", n: "Mapa da Cidade", i: "pin" },
    { r: "notificacoes", n: "Notificações", i: "bell" },
    { r: "perfil", n: "Perfil", i: "user" },
  ],
  gestor: [
    { r: "gestao", n: "Dashboard", i: "home" },
    { r: "gestao/ocorrencias", n: "Ocorrências", i: "list" },
    { r: "gestao/mapa", n: "Mapa Inteligente", i: "pin" },
    { r: "gestao/triagem", n: "Triagem da IA", i: "camera" },
    { r: "gestao/sinalizacoes", n: "Sinalizações", i: "alert" },
    { r: "gestao/recursos", n: "Recursos", i: "users" },
    { r: "gestao/estatisticas", n: "Estatísticas e Relatórios", i: "chart" },
    { r: "gestao/alertas", n: "Alertas por E-mail", i: "bell" },
    { r: "perfil", n: "Meu Perfil", i: "user" },
  ],
  admin: [
    { r: "admin", n: "Painel Administrativo", i: "home" },
    { r: "admin/municipios", n: "Municípios", i: "building" },
    { r: "admin/administradores", n: "Administradores Municipais", i: "shield" },
    { r: "admin/cidadaos", n: "Cidadãos", i: "users" },
    { r: "admin/monitoramento", n: "Monitoramento de Ocorrências", i: "activity" },
    { r: "admin/tipos", n: "Tipos de Ocorrência", i: "tool" },
    { r: "admin/auditoria", n: "Auditoria", i: "list" },
    { r: "gestao/mapa", n: "Mapa Inteligente", i: "pin" },
    { r: "gestao/triagem", n: "Triagem da IA", i: "camera" },
    { r: "gestao/sinalizacoes", n: "Sinalizações", i: "alert" },
    { r: "gestao/recursos", n: "Recursos", i: "users" },
    { r: "gestao/estatisticas", n: "Estatísticas e Relatórios", i: "chart" },
    { r: "gestao/alertas", n: "Alertas por E-mail", i: "bell" },
    { r: "perfil", n: "Meu Perfil", i: "user" },
  ],
};
const BOTTOM = {
  cidadao: [
    { r: "inicio", n: "Início", i: "home" },
    { r: "registrar", n: "Registrar", i: "plus" },
    { r: "minhas", n: "Minhas", i: "list" },
    { r: "mapa", n: "Mapa", i: "pin" },
    { r: "perfil", n: "Perfil", i: "user" },
  ],
  gestor: [
    { r: "gestao", n: "Início", i: "home" },
    { r: "gestao/ocorrencias", n: "Ocorrências", i: "list" },
    { r: "gestao/mapa", n: "Mapa", i: "pin" },
    { r: "gestao/triagem", n: "Triagem", i: "camera" },
    { r: "gestao/estatisticas", n: "Relatórios", i: "chart" },
  ],
  admin: [
    { r: "admin", n: "Painel", i: "home" },
    { r: "admin/municipios", n: "Cidades", i: "building" },
    { r: "admin/monitoramento", n: "Ocorrências", i: "activity" },
    { r: "admin/administradores", n: "Equipe", i: "shield" },
    { r: "perfil", n: "Perfil", i: "user" },
  ],
};

const homeDo = (papel) => ({ cidadao: "#/inicio", gestor: "#/gestao", admin: "#/admin" })[papel] || "#/entrar";

// registra uma rota: fn(params, query) devolve { corpo, titulo?, sub?, acoes? }
function rota(path, papeis, fn, meta = {}) {
  ROTAS.push({ path, papeis, fn, titulo: meta.titulo || "", nav: meta.nav || path });
}
function casarRota(caminho) {
  const partes = caminho.split("/").filter(Boolean);
  for (const r of ROTAS) {
    const pp = r.path.split("/").filter(Boolean);
    if (pp.length !== partes.length) continue;
    const params = {};
    let ok = true;
    pp.forEach((seg, i) => {
      if (seg.startsWith(":")) params[seg.slice(1)] = decodeURIComponent(partes[i]);
      else if (seg !== partes[i]) ok = false;
    });
    if (ok) return { rota: r, params };
  }
  return null;
}

// cidade em uso: gestor = a sua; admin = a escolhida no topo; cidadão = a de residência ou a primeira
function idAreaAtual() {
  const u = sessao.usuario;
  if (!u) return null;
  if (u.papel === "gestor") return u.id_area_gestao;
  if (u.papel === "admin") return estado.idArea;
  return u.id_area_residencia || (estado.areas[0] && estado.areas[0].id_area) || null;
}
function nomeCidade(id) {
  const a = estado.areas.find((x) => x.id_area === id) || estado.adminAreas.find((x) => x.id_area === id);
  return a ? a.nome : "Sua cidade";
}
// acrescenta a cidade às consultas do admin (gestor e cidadão já são limitados pelo servidor)
function comArea(q = {}) {
  if (sessao.papel === "admin" && estado.idArea) q.id_area = estado.idArea;
  return q;
}
function contornoDaCidade(id) {
  const a = estado.areas.find((x) => x.id_area === id);
  return a ? a.feature : null;
}
function iniciais(nome) {
  return (nome || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

const LOGO_SVG = '<svg viewBox="0 0 64 44" aria-hidden="true"><path d="M22 2h20l20 40H2z" fill="#f6c744"/><path d="M32 8 40 40M32 8 24 40" stroke="#1d1d1b" stroke-width="2.2" stroke-dasharray="4 4" fill="none"/></svg>';
function logoHtml(sub) {
  return LOGO_SVG + `<div class="marca">Paviment<b>AI</b></div><div class="sub">${sub}</div>`;
}
const SUB_PAPEL = { cidadao: "Área do Cidadão", gestor: "Gestão Municipal", admin: "Admin Master" };

// ---------------------------------------------------------------- casca do aplicativo
function montarCasca(rt) {
  const papel = sessao.papel;
  const u = sessao.usuario;
  const cidade = nomeCidade(idAreaAtual());
  const ativo = (r) => (rt.nav === r ? "ativo" : "");

  const menu = h("nav", { class: papel === "admin" ? "nav nav-admin" : "nav" },
    NAV[papel].map((n) => h("a", {
      href: "#/" + n.r,
      class: ativo(n.r),
      "data-r": n.r,
      onclick: () => fecharMenu(),
      html: ic(n.i, 19) + `<span>${n.n}</span>` + (n.r === "notificacoes" ? "" : ""),
    })));

  const side = h("aside", { class: papel === "admin" ? "side side-admin" : "side", id: "side", "aria-label": "Menu" },
    h("a", { class: "logo", href: homeDo(papel), html: logoHtml(SUB_PAPEL[papel]) }),
    menu,
    h("div", { class: "side-rodape" },
      h("a", { href: "#", onclick: (e) => { e.preventDefault(); sairDaConta(); }, html: ic("logout", 19) + "<span>Sair da Conta</span>" }),
      h("div", { class: "skyline", "aria-hidden": "true" }),
      h("div", { class: "cidade-rod", html: ic("pin", 15) + `<span>${cidade}</span>` })));

  let seletorCidade;
  if (papel === "admin") {
    seletorCidade = h("select", {
      "aria-label": "Cidade",
      onchange: (e) => { estado.idArea = Number(e.target.value); renderRota(); },
    }, estado.adminAreas.map((a) => h("option", { value: a.id_area, selected: a.id_area === estado.idArea }, a.nome)));
  }

  const topo = h("header", { class: "topo" },
    h("button", { class: "icone-btn menu-m", "aria-label": "Abrir menu", onclick: abrirMenu, html: ic("menu", 24), style: { color: "#f1ecdc" } }),
    h("div", { class: "cidade" }, h("span", { class: "cidade-nome", html: ic("pin", 16) }), h("span", { class: "cidade-nome" }, cidade)),
    h("div", { class: "logo-m", html: `<div class="marca">Paviment<b>AI</b></div><div class="sub">${SUB_PAPEL[papel]}</div>` }),
    h("div", { class: "direita" },
      seletorCidade,
      papel === "cidadao" ? h("a", { href: "#/notificacoes", class: "sino", "aria-label": "Notificações", html: ic("bell", 22) + `<span class="ponto"${estado.notificacoesNaoLidas ? "" : " hidden"}>${estado.notificacoesNaoLidas > 99 ? "99+" : estado.notificacoesNaoLidas || ""}</span>`, style: { color: "#f1ecdc" } }) : null,
      h("a", { href: "#/perfil", class: "avatar", "aria-label": "Meu perfil", style: { textDecoration: "none" } }, iniciais(u.nome))));

  const hero = h("section", { class: "hero" },
    h("h1", {}, rt.titulo || ""),
    h("p", {}),
    h("div", { class: "acao" }));

  const conteudo = h("div", { class: "conteudo" });
  const principal = h("main", { class: "principal" }, topo, hero, conteudo);

  const bottom = h("nav", { class: "bottom", "aria-label": "Navegação" },
    BOTTOM[papel].map((n) => h("a", { href: "#/" + n.r, class: ativo(n.r), html: ic(n.i, 20) + `<span>${n.n}</span>` })));

  const fundo = h("div", { class: "fundo-menu", hidden: true, onclick: fecharMenu });
  const raiz = h("div", { class: "shell" }, side, principal, fundo, bottom);
  return { raiz, hero, conteudo, side, fundo };
}
function abrirMenu() {
  document.getElementById("side").classList.add("aberto");
  const f = document.querySelector(".fundo-menu");
  if (f) f.hidden = false;
}
function fecharMenu() {
  const s = document.getElementById("side");
  if (s) s.classList.remove("aberto");
  const f = document.querySelector(".fundo-menu");
  if (f) f.hidden = true;
}

async function renderRota() {
  const versao = ++estado.versao;
  const bruto = location.hash.replace(/^#\/?/, "");
  const caminho = bruto.split("?")[0];
  const query = Object.fromEntries(new URLSearchParams(bruto.split("?")[1] || ""));
  const primeiro = caminho.split("/").filter(Boolean)[0] || "";
  const raiz = document.getElementById("app");

  if (!primeiro && !sessao.logada) { raiz.replaceChildren(telaInicial()); window.scrollTo(0, 0); return; }
  if (ROTAS_ACESSO.includes(primeiro)) {
    if (sessao.logada) { location.hash = homeDo(sessao.papel); return; }
    raiz.replaceChildren(telaAcesso(primeiro, query));
    return;
  }
  if (!sessao.logada) { location.hash = "#/entrar"; return; }

  const achado = casarRota(caminho);
  if (!achado || !achado.rota.papeis.includes(sessao.papel)) {
    location.hash = homeDo(sessao.papel);
    return;
  }
  const casca = montarCasca(achado.rota);
  raiz.replaceChildren(casca.raiz);
  casca.conteudo.append(carregando());
  try {
    const r = await achado.rota.fn(achado.params, query);
    if (versao !== estado.versao) return;
    if (r.titulo) casca.hero.querySelector("h1").textContent = r.titulo;
    if (r.sub !== undefined) casca.hero.querySelector("p").textContent = r.sub;
    if (r.sub === undefined && !achado.rota.sub) casca.hero.querySelector("p").remove();
    if (r.acoes) casca.hero.querySelector(".acao").append(...[].concat(r.acoes));
    else casca.hero.querySelector(".acao").remove();
    casca.conteudo.replaceChildren(r.corpo);
  } catch (e) {
    if (versao !== estado.versao) return;
    if (e.status === 401) return;
    casca.conteudo.replaceChildren(erroTela(e));
  }
}

async function sairDaConta() {
  const ok = await confirmar("Você vai sair do PavimentAI neste aparelho.", { titulo: "Sair da conta", ok: "Sair" });
  if (!ok) return;
  if (typeof window.limparRascunhoRegistro === "function") await window.limparRascunhoRegistro();
  const t = sessao.tokens;
  if (t && t.refresh) { try { await api("POST", "/auth/logout", { corpo: { refresh_token: t.refresh }, semAuth: true }); } catch (e) { /* sessão já encerrada */ } }
  pararMonitorNotificacoes();
  sessao.sair();
  estado.idArea = null;
  location.hash = "#/entrar";
}

// ---------------------------------------------------------------- telas de acesso
function cartaoAcesso(titulo, desc, corpo, rodape) {
  return h("div", { class: "auth" },
    h("div", { class: "auth-cartao" },
      h("div", { class: "logo", html: logoHtml("Zeladoria urbana colaborativa") }),
      h("h2", {}, titulo),
      desc ? h("p", { class: "desc" }, desc) : null,
      corpo,
      rodape ? h("div", { class: "auth-rodape" }, rodape) : null));
}

function campo(rotulo, input, ajuda) {
  return h("div", { class: "campo" }, h("label", {}, rotulo), input, ajuda ? h("span", { class: "ajuda" }, ajuda) : null);
}

function campoSenha(rotulo, input, ajuda) {
  const botao = h("button", {
    class: "senha-toggle",
    type: "button",
    "aria-label": "Mostrar senha",
    "aria-pressed": "false",
    html: ic("eye", 18),
  });
  botao.addEventListener("click", () => {
    const mostrar = input.type === "password";
    input.type = mostrar ? "text" : "password";
    botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
    botao.setAttribute("aria-pressed", mostrar ? "true" : "false");
  });
  input.classList.add("entrada-senha");
  return campo(rotulo, h("div", { class: "campo-senha" }, input, botao), ajuda);
}

function aplicarMascaraTelefone(input) {
  input.inputMode = "tel";
  input.maxLength = 15;
  input.addEventListener("input", () => {
    const digitos = String(input.value).replace(/\D/g, "").slice(0, 11);
    if (!digitos) {
      input.value = "";
    } else if (digitos.length <= 2) {
      input.value = "(" + digitos + (digitos.length === 2 ? ") " : "");
    } else if (digitos.length <= 6) {
      input.value = "(" + digitos.slice(0, 2) + ") " + digitos.slice(2);
    } else if (digitos.length <= 10) {
      input.value = "(" + digitos.slice(0, 2) + ") " + digitos.slice(2, 6) + "-" + digitos.slice(6);
    } else {
      input.value = "(" + digitos.slice(0, 2) + ") " + digitos.slice(2, 7) + "-" + digitos.slice(7);
    }
  });
  if (input.value) input.dispatchEvent(new Event("input"));
  return input;
}

function telaAcesso(tela, q) {
  if (tela === "entrar") return telaEntrar();
  if (tela === "cadastro") return telaCadastro();
  if (tela === "verificar") return telaVerificar(q.email || estado.emailPendente || "");
  if (tela === "esqueci") return telaEsqueci();
  return telaRedefinir(q.email || "");
}

function botaoEnvio(txt) {
  return h("button", { class: "btn btn-pri btn-bloco", type: "submit" }, txt);
}
function ligarEnvio(form, fn, erroEl) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    erroEl.textContent = "";
    try { await fn(new FormData(form)); }
    catch (err) { erroEl.textContent = err.message; }
    finally { btn.disabled = false; }
  });
}

function telaEntrar() {
  const erro = h("p", { class: "erro-campo", role: "alert" });
  const form = h("form", { class: "form" },
    campo("E-mail", h("input", { class: "entrada", name: "email", type: "email", required: true, autocomplete: "email", placeholder: "seu@email.com" })),
    campoSenha("Senha", h("input", { class: "entrada", name: "senha", type: "password", required: true, autocomplete: "current-password" })),
    erro,
    botaoEnvio("Entrar"));
  ligarEnvio(form, async (fd) => {
    const email = String(fd.get("email")).trim().toLowerCase();
    try {
      const t = await api("POST", "/auth/login", { formulario: { username: email, password: fd.get("senha") }, semAuth: true });
      sessao.salvarTokens({ access: t.access_token, refresh: t.refresh_token });
      sessao.usuario = await api("GET", "/auth/eu");
      await carregarBase();
      iniciarMonitorNotificacoes();
      toast("Bem-vindo(a), " + sessao.usuario.nome.split(" ")[0]);
      location.hash = homeDo(sessao.papel);
    } catch (e) {
      if (e.status === 403 && /suspensa/i.test(e.message)) {
        const texto = h("textarea", { class: "entrada", maxlength: 1000, placeholder: "Explique por que a conta deve ser reativada (mínimo de 20 letras)" });
        modal({ titulo: "Conta suspensa", corpo: h("div", { class: "form" }, h("p", {}, e.message), campo("Seu recurso", texto)), acoes: [
          { texto: "Fechar", classe: "btn-sec" },
          { texto: "Enviar recurso", classe: "btn-pri", onclick: async () => {
            try { const r = await api("POST", "/contas/recurso", { corpo: { email, senha: fd.get("senha"), texto: texto.value.trim() }, semAuth: true }); toast(r.mensagem); }
            catch (x) { toast(x.message, "erro"); return false; }
          } },
        ] });
      }
      if (e.status === 403 && /confirme seu e-mail/i.test(e.message)) {
        estado.emailPendente = email;
        location.hash = "#/verificar?email=" + encodeURIComponent(email);
        return;
      }
      throw e;
    }
  }, erro);
  return cartaoAcesso("Entrar", "Acesse sua conta para acompanhar a zeladoria da cidade.", form,
    h("div", {},
      h("a", { href: "#/esqueci" }, "Esqueci minha senha"),
      h("p", {}, "Ainda não tem conta? ", h("a", { href: "#/cadastro" }, "Cadastre-se"))),
  );
}

function telaCadastro() {
  const erro = h("p", { class: "erro-campo", role: "alert" });
  const senha = h("input", { class: "entrada", name: "senha", type: "password", required: true, minlength: 8, autocomplete: "new-password" });
  const confirmarSenha = h("input", { class: "entrada", name: "confirmar_senha", type: "password", required: true, minlength: 8, autocomplete: "new-password" });
  const telefone = aplicarMascaraTelefone(h("input", { class: "entrada", name: "telefone", type: "tel", required: true, placeholder: "(11) 90000-0000", autocomplete: "tel" }));
  const validarConfirmacao = () => {
    const mensagem = confirmarSenha.value && confirmarSenha.value !== senha.value ? "As senhas não coincidem." : "";
    confirmarSenha.setCustomValidity(mensagem);
  };
  senha.addEventListener("input", validarConfirmacao);
  confirmarSenha.addEventListener("input", validarConfirmacao);
  const aceite = h("input", { type: "checkbox", name: "aceite_termos", required: true });
  const aceiteTermos = h("label", { class: "check" }, aceite,
    h("span", {}, "Li e aceito os ", h("a", { href: "termos.html", target: "_blank", rel: "noopener" }, "Termos de Uso e a Política de Privacidade"), "."));
  const form = h("form", { class: "form" },
    campo("Nome completo", h("input", { class: "entrada", name: "nome", required: true, minlength: 2, maxlength: 120, autocomplete: "name" })),
    campo("E-mail", h("input", { class: "entrada", name: "email", type: "email", required: true, autocomplete: "email" })),
    campo("Telefone com DDD", telefone),
    campoSenha("Senha", senha, "Mínimo de 8 caracteres."),
    campoSenha("Confirmar senha", confirmarSenha),
    aceiteTermos,
    erro,
    botaoEnvio("Criar conta"));
  ligarEnvio(form, async (fd) => {
    const email = String(fd.get("email")).trim().toLowerCase();
    await api("POST", "/auth/cadastro", {
      corpo: {
        nome: fd.get("nome"),
        email,
        telefone: fd.get("telefone"),
        senha: fd.get("senha"),
        aceite_termos: aceite.checked,
      },
      semAuth: true,
    });
    estado.emailPendente = email;
    toast("Conta criada. Confirme seu e-mail com o código enviado.");
    location.hash = "#/verificar?email=" + encodeURIComponent(email);
  }, erro);
  return cartaoAcesso("Criar conta", "Cadastre-se para registrar problemas na sua cidade.", form,
    h("span", {}, "Já tem conta? ", h("a", { href: "#/entrar" }, "Entrar")));
}

function telaVerificar(email) {
  const erro = h("p", { class: "erro-campo", role: "alert" });
  const info = h("p", { class: "ajuda" });
  const form = h("form", { class: "form" },
    campo("E-mail", h("input", { class: "entrada", name: "email", type: "email", required: true, value: email })),
    campo("Código de 6 dígitos", h("input", { class: "entrada", name: "codigo", inputmode: "numeric", pattern: "\\d{6}", maxlength: 6, required: true, autocomplete: "one-time-code" }), "Enviamos o código para o seu e-mail. Ele vale por 30 minutos."),
    erro,
    botaoEnvio("Confirmar e-mail"),
    h("button", {
      class: "btn btn-fan btn-bloco", type: "button",
      onclick: async () => {
        const e = form.querySelector("[name=email]").value.trim().toLowerCase();
        try { await api("POST", "/auth/reenviar-codigo", { corpo: { email: e }, semAuth: true }); info.textContent = "Se a conta estiver pendente, um novo código foi enviado."; }
        catch (err) { erro.textContent = err.message; }
      },
    }, "Reenviar código"));
  ligarEnvio(form, async (fd) => {
    await api("POST", "/auth/verificar-email", { corpo: { email: String(fd.get("email")).trim().toLowerCase(), codigo: fd.get("codigo") }, semAuth: true });
    toast("E-mail confirmado. Agora é só entrar.");
    location.hash = "#/entrar";
  }, erro);
  return cartaoAcesso("Confirme seu e-mail", "Digite o código que enviamos para você.", h("div", {}, form, info),
    h("a", { href: "#/entrar" }, "Voltar para entrar"));
}

function telaEsqueci() {
  const erro = h("p", { class: "erro-campo", role: "alert" });
  const form = h("form", { class: "form" },
    campo("E-mail da sua conta", h("input", { class: "entrada", name: "email", type: "email", required: true })),
    erro,
    botaoEnvio("Enviar código"));
  ligarEnvio(form, async (fd) => {
    const email = String(fd.get("email")).trim().toLowerCase();
    await api("POST", "/auth/esqueci-senha", { corpo: { email }, semAuth: true });
    toast("Se a conta existir, enviamos um código para o seu e-mail.");
    location.hash = "#/redefinir?email=" + encodeURIComponent(email);
  }, erro);
  return cartaoAcesso("Esqueci minha senha", "Vamos enviar um código de 6 dígitos para o seu e-mail.", form,
    h("a", { href: "#/entrar" }, "Voltar para entrar"));
}

function telaRedefinir(email) {
  const erro = h("p", { class: "erro-campo", role: "alert" });
  const form = h("form", { class: "form" },
    campo("E-mail", h("input", { class: "entrada", name: "email", type: "email", required: true, value: email })),
    campo("Código de 6 dígitos", h("input", { class: "entrada", name: "codigo", inputmode: "numeric", pattern: "\\d{6}", maxlength: 6, required: true })),
    campoSenha("Nova senha", h("input", { class: "entrada", name: "senha", type: "password", required: true, minlength: 8, autocomplete: "new-password" }), "Mínimo de 8 caracteres. Isso encerra as sessões abertas."),
    erro,
    botaoEnvio("Salvar nova senha"));
  ligarEnvio(form, async (fd) => {
    await api("POST", "/auth/redefinir-senha", {
      corpo: { email: String(fd.get("email")).trim().toLowerCase(), codigo: fd.get("codigo"), senha_nova: fd.get("senha") },
      semAuth: true,
    });
    toast("Senha alterada. Entre com a nova senha.");
    location.hash = "#/entrar";
  }, erro);
  return cartaoAcesso("Nova senha", "Use o código recebido por e-mail.", form, h("a", { href: "#/entrar" }, "Voltar para entrar"));
}

// ---------------------------------------------------------------- carga inicial
async function carregarBase() {
  try {
    const g = await api("GET", "/areas", { semAuth: true });
    estado.areas = g.features.map((f) => ({ ...f.properties, feature: f }));
  } catch (e) { estado.areas = []; }
  try {
    estado.tipos = await api("GET", "/ocorrencias/tipos", { semAuth: true });
  } catch (e) {
    estado.tipos = [];
    console.error("Não foi possível carregar os tipos de ocorrência.", e);
  }
  if (sessao.papel === "admin") {
    try {
      estado.adminAreas = await api("GET", "/admin/areas");
      if (!estado.idArea || !estado.adminAreas.some((a) => a.id_area === estado.idArea)) {
        const ativaComDados = estado.adminAreas.find((a) => a.ativa && a.ocorrencias_total > 0);
        const comDados = estado.adminAreas.find((a) => a.ocorrencias_total > 0);
        const ativa = estado.adminAreas.find((a) => a.ativa);
        const inicial = ativaComDados || comDados || ativa || estado.adminAreas[0];
        estado.idArea = inicial ? inicial.id_area : null;
      }
    } catch (e) { estado.adminAreas = []; }
  }
}

// ---------------------------------------------------------------- perfil (todos os papéis)
rota("perfil", ["cidadao", "gestor", "admin"], async () => {
  const u = await api("GET", "/auth/eu");
  sessao.usuario = u;
  const cidadeRes = u.municipio_residencia ? `${u.municipio_residencia} - ${u.uf_residencia}` : "Ainda não informada";
  const cidadeGes = u.id_area_gestao ? nomeCidade(u.id_area_gestao) : null;
  const linhaInfo = (rot, valor) => h("div", { class: "linha" }, h("span", { class: "muted" }, rot), h("b", {}, valor));

  const cartaoDados = h("div", { class: "cartao" },
    h("div", { class: "sessao-linha" },
      h("div", { class: "linha" },
        h("div", { class: "avatar", style: { width: "64px", height: "64px", fontSize: "20px" } }, iniciais(u.nome)),
        h("div", {},
          h("h2", { style: { fontSize: "26px" } }, u.nome),
          h("p", { class: "muted" }, u.email),
          h("div", { class: "linha", style: { marginTop: "6px" } }, badge(ROTULO_PAPEL[u.papel], "preto"), u.email_verificado ? badge("E-mail confirmado", "verde") : badge("E-mail pendente", "amarelo")))),
      h("button", { class: "btn btn-pri", onclick: () => editarPerfil(u), html: ic("edit", 16) + "<span>Editar Perfil</span>" })),
    h("div", { class: "linha", style: { marginTop: "14px", gap: "22px" } },
      linhaInfo("Telefone", u.telefone),
      cidadeGes ? linhaInfo("Município que administra", cidadeGes) : null));

  const blocos = [];

  if (u.papel === "cidadao") {
    const inputCep = h("input", { class: "entrada", placeholder: "00000-000", inputmode: "numeric", maxlength: 9, value: "" });
    const resultado = h("p", { class: "ajuda" });
    const btnCep = h("button", {
      class: "btn btn-sec", onclick: async () => {
        const d = soDigitos(inputCep.value);
        if (d.length !== 8) { resultado.textContent = "Informe um CEP com 8 números."; return; }
        try {
          const r = await api("GET", "/cep/" + d);
          resultado.textContent = r.atendido
            ? "Essa cidade é atendida pelo PavimentAI."
            : "Essa cidade ainda não é atendida pelo PavimentAI.";
          if (r.atendido) {
            const ok = await confirmar(`Salvar este CEP como sua residência? Você só poderá trocar a cidade de residência a cada 30 dias.`, { titulo: "Residência", ok: "Salvar" });
            if (ok) {
              const up = await api("PUT", "/auth/residencia", { corpo: { cep: d } });
              sessao.usuario = up;
              toast("Residência salva.");
              renderRota();
            }
          }
        } catch (e) { resultado.textContent = e.message; }
      },
      html: ic("search", 16) + "<span>Consultar CEP</span>",
    });
    blocos.push(h("div", { class: "cartao" },
      h("h3", {}, "Residência"),
      h("p", { class: "muted", style: { marginBottom: "12px" } }, "Informe seu CEP para registrar ocorrências na cidade onde você mora. Algumas cidades só aceitam registros de moradores."),
      h("div", { class: "linha" }, inputCep, btnCep),
      resultado,
      h("div", { class: "linha", style: { marginTop: "10px" } }, linhaInfo("Atual:", cidadeRes))));
  }

  blocos.push(h("div", { class: "cartao" },
    h("div", { class: "sessao-linha" },
      h("div", { class: "linha" }, h("span", { html: ic("lock", 22) }), h("div", {}, h("h3", {}, "Segurança"), h("p", { class: "muted" }, "Atualize sua senha para manter sua conta segura."))),
      h("button", { class: "btn btn-sec", onclick: alterarSenha, html: ic("lock", 16) + "<span>Alterar Senha</span>" }))));

  if (u.papel === "cidadao") {
    const suportaNotificacoes = typeof window.Notification !== "undefined";
    const pref = suportaNotificacoes && Notification.permission === "granted" && notificacoesDoNavegadorAtivas();
    const sw = h("input", {
      type: "checkbox",
      checked: pref,
      disabled: !suportaNotificacoes,
      onchange: async (e) => {
        if (!e.target.checked) {
          try { localStorage.setItem("pavimentai.notif", "0"); }
          catch (x) { e.target.checked = true; toast("Não foi possível salvar essa preferência.", "erro"); return; }
          toast("Alertas do navegador desativados.");
          return;
        }
        try {
          const permissao = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
          if (permissao !== "granted") {
            e.target.checked = false;
            localStorage.setItem("pavimentai.notif", "0");
            toast("Permissão para notificações não concedida.", "erro");
            return;
          }
          localStorage.setItem("pavimentai.notif", "1");
          await sincronizarSino(false);
          toast("Alertas do navegador ativados enquanto o PavimentAI estiver aberto.");
        } catch (x) {
          e.target.checked = false;
          toast(x.message || "Não foi possível ativar os alertas do navegador.", "erro");
        }
      },
    });
    blocos.push(h("div", { class: "cartao" },
      h("div", { class: "sessao-linha" },
        h("div", { class: "linha" }, h("span", { html: ic("bell", 22) }), h("div", {}, h("h3", {}, "Notificações"), h("p", { class: "muted" }, suportaNotificacoes ? "Receba alertas do navegador enquanto o PavimentAI estiver aberto." : "Seu navegador não oferece alertas do sistema; as notificações continuam disponíveis no app."))),
        h("label", { class: "switch" }, sw, h("span", {})))));
  }

  const cidadeNome = u.id_area_gestao || u.id_area_residencia ? nomeCidade(u.id_area_gestao || u.id_area_residencia) : "—";
  blocos.push(h("div", { class: "cartao" },
    h("div", { class: "sessao-linha" },
      h("div", { class: "linha" }, h("span", { html: ic("info", 22) }), h("div", {}, h("h3", {}, "Sobre o Município"), h("p", { class: "muted" }, "Cidade: " + cidadeNome))))));

  blocos.push(h("div", { class: "cartao cartao-amarelo-claro" },
    h("div", { class: "sessao-linha" },
      h("div", { class: "linha" }, h("span", { html: ic("logout", 22) }), h("div", {}, h("h3", {}, "Sair da Conta"), h("p", { class: "muted" }, "Encerre sua sessão com segurança."))),
      h("button", { class: "btn btn-perigo", onclick: sairDaConta, html: ic("logout", 16) + "<span>Sair</span>" }))));

  if (u.papel === "cidadao") {
    blocos.push(h("div", { class: "cartao" },
      h("div", { class: "sessao-linha" },
        h("div", {}, h("h3", {}, "Excluir minha conta"), h("p", { class: "muted" }, "Seus dados pessoais são anonimizados. O histórico das ocorrências continua na estatística da cidade.")),
        h("button", { class: "btn btn-perigo", onclick: excluirConta, html: ic("trash", 16) + "<span>Excluir conta</span>" }))));
  }

  return {
    titulo: "Meu Perfil",
    sub: "Gerencie suas informações e preferências",
    corpo: h("div", { class: "form", style: { gap: "16px" } }, cartaoDados, ...blocos),
  };
}, { titulo: "Meu Perfil" });

function editarPerfil(u) {
  const nome = h("input", { class: "entrada", value: u.nome, required: true, minlength: 2, maxlength: 120 });
  const tel = aplicarMascaraTelefone(h("input", { class: "entrada", value: u.telefone, type: "tel", autocomplete: "tel" }));
  const erro = h("p", { class: "erro-campo" });
  modal({
    titulo: "Editar Perfil",
    corpo: h("div", { class: "form" }, campo("Nome", nome), campo("Telefone com DDD", tel), erro),
    acoes: [{
      texto: "Salvar", classe: "btn-pri",
      onclick: async () => {
        try {
          sessao.usuario = await api("PATCH", "/auth/me", { corpo: { nome: nome.value, telefone: tel.value } });
          toast("Perfil atualizado.");
          renderRota();
        } catch (e) { erro.textContent = e.message; return false; }
      },
    }, { texto: "Cancelar", classe: "btn-sec" }],
  });
}

function alterarSenha() {
  const atual = h("input", { class: "entrada", type: "password", autocomplete: "current-password" });
  const nova = h("input", { class: "entrada", type: "password", minlength: 8, autocomplete: "new-password" });
  const erro = h("p", { class: "erro-campo" });
  modal({
    titulo: "Alterar senha",
    corpo: h("div", { class: "form" }, campoSenha("Senha atual", atual), campoSenha("Nova senha", nova, "Mínimo de 8 caracteres. Isso encerra as sessões abertas."), erro),
    acoes: [{
      texto: "Alterar", classe: "btn-pri",
      onclick: async () => {
        try {
          await api("POST", "/auth/me/senha", { corpo: { senha_atual: atual.value, senha_nova: nova.value } });
          pararMonitorNotificacoes();
          sessao.sair();
          toast("Senha alterada. Entre novamente.");
          location.hash = "#/entrar";
        } catch (e) { erro.textContent = e.message; return false; }
      },
    }, { texto: "Cancelar", classe: "btn-sec" }],
  });
}

function excluirConta() {
  const senha = h("input", { class: "entrada", type: "password", autocomplete: "current-password" });
  const erro = h("p", { class: "erro-campo" });
  modal({
    titulo: "Excluir minha conta",
    corpo: h("div", { class: "form" }, h("p", {}, "Esta ação não pode ser desfeita. Para confirmar, digite sua senha."), campoSenha("Senha", senha), erro),
    acoes: [{
      texto: "Excluir conta", classe: "btn-perigo",
      onclick: async () => {
        try {
          await api("DELETE", "/auth/me", { corpo: { senha: senha.value } });
          pararMonitorNotificacoes();
          sessao.sair();
          toast("Conta encerrada.");
          location.hash = "#/entrar";
        } catch (e) { erro.textContent = e.message; return false; }
      },
    }, { texto: "Cancelar", classe: "btn-sec" }],
  });
}

// ---------------------------------------------------------------- inicialização
async function iniciar() {
  sessao.carregar();
  window.addEventListener("hashchange", renderRota);
  if (sessao.tokens) {
    try { sessao.usuario = await api("GET", "/auth/eu"); }
    catch (e) { sessao.sair(); }
  }
  if (sessao.logada) {
    await carregarBase();
    iniciarMonitorNotificacoes();
  }
  if (sessao.logada && (!location.hash || location.hash === "#")) location.hash = homeDo(sessao.papel);
  renderRota();
}
// os scripts estão no fim do body (executam de forma síncrona), então basta o DOM pronto
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();