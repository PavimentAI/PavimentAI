// Administração da plataforma (papel admin): painel, municípios, administradores, cidadãos, monitoramento e tipos.

// ---------------------------------------------------------------- painel
rota("admin", ["admin"], async () => {
  const [areas, res, usuarios, alertas] = await Promise.all([
    api("GET", "/admin/areas"),
    api("GET", "/gestao/resumo"),
    api("GET", "/admin/usuarios", { query: { papel: "cidadao", limite: 1 } }),
    api("GET", "/gestao/alertas", { query: { limite: 5 } }).catch(() => ({ itens: [] })),
  ]);
  const totalOc = areas.reduce((a, x) => a + x.ocorrencias_total, 0);
  const ps = res.por_status;
  const resolvidas = ps.resolvida || 0;
  const pct = totalOc ? (resolvidas / totalOc) * 100 : 0;
  const kpi = (cls, icone, valor, rot, extra) => h("div", { class: "kpi " + cls },
    h("span", { html: ic(icone, 24) }), h("div", { class: "valor" }, valor), h("div", { class: "rotulo" }, rot), extra ? h("div", { class: "var" }, extra) : null);

  const porTipo = {};
  res.abertas_por_tipo_e_gravidade.forEach((x) => { porTipo[x.tipo] = (porTipo[x.tipo] || 0) + x.n; });
  const somaT = Object.values(porTipo).reduce((a, b) => a + b, 0) || 1;
  const maxC = Math.max(1, ...areas.map((a) => a.ocorrencias_total));

  return {
    titulo: "Painel Administrativo",
    sub: "Gerencie toda a plataforma de forma eficiente.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "grade g4" },
        kpi("escuro", "alert", fmtNum(totalOc), "Ocorrências registradas"),
        kpi("amarelo", "building", fmtNum(areas.length), "Municípios cadastrados"),
        kpi("claro", "users", fmtNum(usuarios.total), "Cidadãos cadastrados"),
        kpi("cinza", "check", fmtPct(pct), "Resolvidas")),
      h("div", { class: "grade g-tudo", style: { alignItems: "start" } },
        h("div", { class: "cartao" }, h("h3", { html: ic("chart", 20) + "<span>Ocorrências por município</span>" }),
          h("div", { class: "grafico-barras" }, areas.slice(0, 8).map((a) => h("div", { class: "col" },
            h("div", { style: { width: "100%", maxWidth: "56px", height: `${(a.ocorrencias_total / maxC) * 180}px`, background: a.ativa ? "#f6c744" : "#bdb7a6", borderRadius: "8px 8px 0 0", minHeight: "2px" } }),
            h("b", {}, fmtNum(a.ocorrencias_total)), h("small", {}, a.nome))))),
        h("div", { class: "cartao" }, h("h3", { html: ic("layers", 20) + "<span>Por tipo de problema</span>" }),
          h("div", { class: "legenda-lista" }, Object.entries(porTipo).map(([t, n], i) => h("div", { class: "l" }, h("i", { style: { background: i ? "#1d1d1b" : "#f6c744" } }), ROTULO_TIPO_CURTO(t), h("b", {}, fmtPct((n / somaT) * 100)))))),
        h("div", { class: "cartao" }, h("h3", { html: ic("alert", 20) + "<span>Alertas recentes</span>" }),
          alertas.itens.length ? h("div", { class: "lista" }, alertas.itens.map((a) => h("div", { class: "alerta-card" }, h("span", { html: ic("bell", 18) }), h("div", {}, h("b", {}, `${a.total_ocorrencias} ocorrências · nível ${a.nivel}`), h("div", { class: "ajuda" }, fmtData(a.criado_em)))))) : h("p", { class: "muted" }, "Nenhum alerta gerado.")),
        h("div", { class: "cartao", style: { gridColumn: "1 / -1" } },
          h("div", { class: "linha-topo" }, h("h3", { html: ic("building", 20) + "<span>Municípios</span>" }), h("a", { href: "#/admin/municipios" }, "Gerenciar →")),
          h("div", { class: "tabela-w compacta" }, h("table", {},
            h("thead", {}, h("tr", {}, ["Município", "Ocorrências", "Abertas", "Gestores", "Moradores", "Situação"].map((t) => h("th", {}, t)))),
            h("tbody", {}, areas.map((a) => h("tr", { class: "clicavel", onclick: () => { estado.idArea = a.id_area; location.hash = "#/admin/municipios"; } },
              h("td", {}, h("b", {}, a.nome)), h("td", {}, fmtNum(a.ocorrencias_total)), h("td", {}, fmtNum(a.ocorrencias_abertas)), h("td", {}, fmtNum(a.gestores)), h("td", {}, fmtNum(a.moradores)),
              h("td", {}, badge(a.ativa ? "Ativo" : "Inativo", a.ativa ? "verde" : "cinza"))))))))),
    ),
  };
}, { titulo: "Painel Administrativo" });

// ---------------------------------------------------------------- municípios
function abrirNovoMunicipio() {
  const uf = h("select", { class: "entrada" }, ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map((u) => h("option", { value: u, selected: u === "SP" }, u)));
  const nome = h("input", { class: "entrada", placeholder: "Nome do município (com ou sem acento)", minlength: 2 });
  const resultado = h("div", { class: "form", style: { gap: "8px" } });
  const erro = h("p", { class: "erro-campo" });
  const buscar = async () => {
    erro.textContent = "";
    resultado.replaceChildren(carregando("Consultando o IBGE…"));
    try {
      const achados = await api("GET", "/admin/municipios/buscar", { query: { uf: uf.value, nome: nome.value.trim() } });
      if (!achados.length) { resultado.replaceChildren(vazio("Nenhum município encontrado com esse nome.", "search")); return; }
      resultado.replaceChildren(...achados.map((a) => h("div", { class: "item", style: { cursor: "default" } },
        h("div", { class: "corpo" }, h("div", { class: "titulo" }, a.nome), h("div", { class: "sub" }, `Código IBGE ${a.codigo_ibge}`)),
        a.ja_cadastrada
          ? badge("Já cadastrado", "cinza")
          : h("div", { class: "linha" },
            h("button", { class: "btn btn-sec btn-peq", onclick: () => previa(a.codigo_ibge, a.nome) }, "Ver contorno"),
            h("button", { class: "btn btn-pri btn-peq", onclick: () => cadastrar(a.codigo_ibge, a.nome) }, "Cadastrar")))));
    } catch (e) { erro.textContent = e.message; resultado.replaceChildren(); }
  };
  const m = modal({
    titulo: "Novo município",
    corpo: h("div", { class: "form" },
      h("p", { class: "muted" }, "O contorno oficial é baixado do IBGE e as ocorrências e moradores já existentes na cidade passam a ser vinculados a ela."),
      h("div", { class: "linha" }, uf, nome, h("button", { class: "btn btn-sec", onclick: buscar, html: ic("search", 16) + "<span>Buscar</span>" })),
      erro, resultado),
    acoes: [{ texto: "Fechar", classe: "btn-sec" }],
  });
  async function previa(codigo, nomeM) {
    try {
      const p = await api("GET", `/admin/municipios/${codigo}/previa`);
      const mapaEl = h("div", { class: "mapa mapa-mini", style: { height: "260px" } });
      modal({
        titulo: `Prévia: ${p.nome || nomeM}`,
        corpo: h("div", { class: "form" }, h("p", { class: "muted" }, `${fmtNum(p.pontos)} pontos no contorno oficial.`), mapaEl),
        acoes: [{ texto: "Cadastrar esta cidade", classe: "btn-pri", onclick: () => cadastrar(codigo, nomeM) }, { texto: "Fechar", classe: "btn-sec" }],
      });
      setTimeout(() => {
        const mp = criarMapa(mapaEl, [(p.limites.lat_min + p.limites.lat_max) / 2, (p.limites.lon_min + p.limites.lon_max) / 2], 11);
        L.geoJSON(p.contorno, { style: { color: "#1d1d1b", weight: 2, fillColor: "#f6c744", fillOpacity: 0.35 } }).addTo(mp);
        mp.fitBounds([[p.limites.lat_min, p.limites.lon_min], [p.limites.lat_max, p.limites.lon_max]], { padding: [10, 10] });
      }, 50);
    } catch (e) { toast(e.message, "erro"); }
  }
  async function cadastrar(codigo, nomeM) {
    const exige = h("input", { type: "checkbox" });
    const confirmacao = h("div", { class: "form" }, h("p", {}, `Cadastrar ${nomeM} como município atendido?`),
      h("label", { class: "check" }, exige, "Exigir residência: só moradores poderão registrar ocorrências nesta cidade"));
    modal({
      titulo: "Confirmar cadastro",
      corpo: confirmacao,
      acoes: [{ texto: "Cancelar", classe: "btn-sec" }, {
        texto: "Cadastrar", classe: "btn-pri",
        onclick: async () => {
          try {
            const a = await api("POST", "/admin/areas", { corpo: { codigo_ibge: codigo, exige_residencia: exige.checked } });
            toast(`${a.nome} cadastrada.`);
            m.fechar();
            await carregarBase();
            estado.idArea = a.id_area;
            renderRota();
          } catch (e) { toast(e.message, "erro"); return false; }
        },
      }],
    });
  }
}

rota("admin/municipios", ["admin"], async () => {
  const areas = await api("GET", "/admin/areas");
  const alterar = async (id, corpo, msg) => {
    try { await api("PATCH", `/admin/areas/${id}`, { corpo }); toast(msg); await carregarBase(); renderRota(); }
    catch (e) { toast(e.message, "erro"); }
  };
  const lista = h("div", { class: "grade g2" }, areas.map((a) => h("div", { class: "cartao", style: { display: "flex", flexDirection: "column", gap: "12px" } },
    h("div", { class: "linha", style: { justifyContent: "space-between" } }, h("h3", {}, a.nome), badge(a.ativa ? "Ativo" : "Inativo", a.ativa ? "verde" : "cinza")),
    h("div", { class: "grade g3", style: { gap: "8px" } },
      h("div", { class: "kpi", style: { padding: "10px" } }, h("div", { class: "valor", style: { fontSize: "20px" } }, fmtNum(a.ocorrencias_total)), h("div", { class: "rotulo" }, "Ocorrências")),
      h("div", { class: "kpi", style: { padding: "10px" } }, h("div", { class: "valor", style: { fontSize: "20px" } }, fmtNum(a.gestores)), h("div", { class: "rotulo" }, "Gestores")),
      h("div", { class: "kpi", style: { padding: "10px" } }, h("div", { class: "valor", style: { fontSize: "20px" } }, fmtNum(a.moradores)), h("div", { class: "rotulo" }, "Moradores"))),
    h("label", { class: "linha check" },
      h("span", { class: "switch" }, h("input", { type: "checkbox", checked: a.exige_residencia, onchange: (e) => alterar(a.id_area, { exige_residencia: e.target.checked }, "Permissão atualizada.") }), h("span", {})),
      h("span", { class: "ajuda" }, "Permitir apenas residentes do município registrarem ocorrências")),
    h("div", { class: "linha", style: { justifyContent: "space-between" } },
      h("label", { class: "linha check" },
        h("span", { class: "switch" }, h("input", { type: "checkbox", checked: a.ativa, onchange: (e) => alterar(a.id_area, { ativa: e.target.checked }, e.target.checked ? "Município ativado." : "Município desativado.") }), h("span", {})),
        h("span", {}, a.ativa ? "Ativo" : "Inativo")),
      h("button", { class: "btn btn-sec btn-peq", onclick: () => { estado.idArea = a.id_area; renderRota(); toast(`${a.nome} selecionada no topo.`); }, html: ic("pin", 14) + "<span>Usar no painel</span>" })))));
  return {
    titulo: "Municípios",
    sub: "Gerencie os municípios cadastrados na plataforma.",
    acoes: [h("button", { class: "btn btn-pri", onclick: abrirNovoMunicipio, html: ic("plus", 18) + "<span>Novo Município</span>" })],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } }, areas.length ? lista : vazio("Nenhum município cadastrado ainda.", "building")),
  };
}, { titulo: "Municípios" });

// ---------------------------------------------------------------- administradores municipais (gestores)
function abrirPromover(u) {
  const sel = h("select", { class: "entrada" }, estado.adminAreas.map((a) => h("option", { value: a.id_area }, a.nome)));
  const erro = h("p", { class: "erro-campo" });
  modal({
    titulo: `Tornar ${u.nome.split(" ")[0]} gestor`,
    corpo: h("div", { class: "form" }, campo("Cidade que vai administrar", sel), erro),
    acoes: [{ texto: "Cancelar", classe: "btn-sec" }, {
      texto: "Confirmar", classe: "btn-pri",
      onclick: async () => {
        try { await api("POST", `/admin/usuarios/${u.id_usuario}/papel`, { corpo: { papel: "gestor", id_area_gestao: Number(sel.value) } }); toast("Gestor definido."); renderRota(); }
        catch (e) { erro.textContent = e.message; return false; }
      },
    }],
  });
}

rota("admin/administradores", ["admin"], async () => {
  const busca = { v: "" };
  const pag = { limite: 50, deslocamento: 0 };
  const corpo = h("div");
  const carregar = async () => {
    corpo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/admin/usuarios", { query: { papel: "gestor", busca: busca.v || undefined, limite: pag.limite, deslocamento: pag.deslocamento } });
      const linhas = r.itens.map((u) => {
        const remover = h("button", {
          class: "btn btn-perigo btn-peq",
          onclick: async () => {
            if (await confirmar(`Remover ${u.nome} da gestão? Ela volta a ser cidadã.`, { ok: "Remover", perigo: true })) {
              await api("POST", `/admin/usuarios/${u.id_usuario}/papel`, { corpo: { papel: "cidadao" } });
              toast("Papel alterado.");
              carregar();
            }
          },
        }, "Remover gestão");
        return h("tr", {},
          h("td", {}, h("b", {}, u.nome)),
          h("td", {}, u.email),
          h("td", {}, u.cidade_gestao || "—"),
          h("td", {}, badge(u.status_conta === "ativa" ? "Ativo" : u.status_conta, u.status_conta === "ativa" ? "verde" : "cinza")),
          h("td", {}, remover));
      });
      const corpoTabela = linhas.length
        ? linhas
        : [h("tr", {}, h("td", { colspan: 5 }, vazio("Nenhum gestor cadastrado.", "shield")))];
      const tabela = h("div", { class: "tabela-w" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Nome", "E-mail", "Cidade que administra", "Status", "Ações"].map((t) => h("th", {}, t)))),
        h("tbody", {}, corpoTabela)));
      corpo.replaceChildren(tabela, paginacao({
        total: r.total,
        limite: pag.limite,
        deslocamento: pag.deslocamento,
        aoMudar: (d) => { pag.deslocamento = d; carregar(); },
      }));
    } catch (e) { corpo.replaceChildren(erroTela(e)); }
  };
  // busca para promover alguém (qualquer papel)
  const resBusca = h("div", { class: "lista" });
  const campoBusca = h("input", { class: "entrada", placeholder: "Buscar cidadão por nome ou e-mail (mín. 2 letras)…", oninput: debounce(async (e) => {
    const t = e.target.value.trim();
    if (t.length < 2) { resBusca.replaceChildren(); return; }
    const r = await api("GET", "/admin/usuarios", { query: { busca: t, limite: 8 } });
    resBusca.replaceChildren(...r.itens.filter((u) => u.papel !== "admin").map((u) => h("div", { class: "item", style: { cursor: "default" } },
      h("div", { class: "corpo" }, h("div", { class: "titulo" }, u.nome), h("div", { class: "sub" }, `${u.email} · ${ROTULO_PAPEL[u.papel]}`)),
      u.papel === "gestor" ? badge("Já é gestor", "cinza") : h("button", { class: "btn btn-pri btn-peq", onclick: () => abrirPromover(u) }, "Tornar gestor"))));
  }, 350) });
  await carregar();
  return {
    titulo: "Administradores Municipais",
    sub: "Gestores responsáveis por cada cidade.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "cartao" }, h("h3", { html: ic("search", 20) + "<span>Promover alguém a gestor</span>" }), campoBusca, h("div", { style: { marginTop: "12px" } }, resBusca)),
      h("div", { class: "filtros" }, h("input", { class: "entrada", placeholder: "Filtrar gestores…", oninput: debounce((e) => { busca.v = e.target.value.trim(); pag.deslocamento = 0; carregar(); }, 350) })),
      corpo),
  };
}, { titulo: "Administradores Municipais" });

// ---------------------------------------------------------------- cidadãos
rota("admin/cidadaos", ["admin"], async () => {
  const pag = { limite: 15, deslocamento: 0 };
  const busca = { v: "" };
  const corpo = h("div");
  const pedirMotivo = (titulo, ok, enviar) => {
    const motivo = h("textarea", { class: "entrada", maxlength: 1000, placeholder: "Motivo (mínimo de 10 letras)" });
    modal({ titulo, corpo: h("div", { class: "form" }, motivo), acoes: [
      { texto: "Cancelar", classe: "btn-sec" },
      { texto: ok, classe: "btn-pri", onclick: async () => {
        try { const r = await enviar(motivo.value.trim()); toast(r.mensagem); carregar(); }
        catch (e) { toast(e.message, "erro"); return false; }
      } },
    ] });
  };
  const ver = async (id) => {
    try {
      const x = await api("GET", `/admin/usuarios/${id}`);
      modal({ titulo: x.nome, corpo: h("div", { class: "form", style: { gap: "6px" } },
        [["E-mail", x.email], ["Telefone", x.telefone || "—"], ["Status", x.status_conta], ["Cadastro", fmtData(x.criado_em)], ["Residência", x.cidade_residencia || "—"], ["Buracos registrados", fmtNum(x.total_buracos)]]
          .map(([k, v]) => h("div", {}, h("span", { class: "muted" }, k + ": "), h("b", {}, v))),
        x.buracos.map((b) => h("div", { class: "ajuda" }, `#${b.id_ocorrencia} · ${b.status} · ${fmtData(b.criado_em, true)}`))),
        acoes: [{ texto: "Fechar", classe: "btn-sec" }] });
    } catch (e) { toast(e.message, "erro"); }
  };
  const acoes = (u) => h("div", { class: "linha" },
    h("button", { class: "btn btn-sec btn-peq", onclick: () => ver(u.id_usuario) }, "Ver"),
    u.status_conta === "ativa" ? h("button", { class: "btn btn-perigo btn-peq", onclick: () => pedirMotivo(`Suspender ${u.nome}?`, "Suspender", (motivo) => api("POST", `/admin/usuarios/${u.id_usuario}/suspender`, { corpo: { motivo } })) }, "Suspender") : null,
    u.status_conta === "suspensa" ? h("button", { class: "btn btn-pri btn-peq", onclick: () => pedirMotivo(`Reativar ${u.nome}?`, "Reativar", (motivo) => api("POST", `/admin/usuarios/${u.id_usuario}/reativar`, { corpo: { motivo } })) }, "Reativar") : null);
  const carregar = async () => {
    corpo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/admin/usuarios", { query: { papel: "cidadao", busca: busca.v || undefined, limite: pag.limite, deslocamento: pag.deslocamento } });
      corpo.replaceChildren(h("div", { class: "tabela-w" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Nome", "E-mail", "Residência", "Status", "Ações"].map((t) => h("th", {}, t)))),
        h("tbody", {}, r.itens.length ? r.itens.map((u) => h("tr", {},
          h("td", {}, h("b", {}, u.nome)), h("td", {}, u.email), h("td", {}, u.cidade_residencia || "—"),
          h("td", {}, badge(u.status_conta === "ativa" ? "Ativo" : u.status_conta, u.status_conta === "ativa" ? "verde" : "cinza")),
          h("td", {}, acoes(u)))) : h("tr", {}, h("td", { colspan: 5 }, vazio("Nenhum cidadão encontrado.", "users")))))),
        h("div", { class: "tabela-w", style: { background: "transparent", boxShadow: "none", marginTop: "-16px" } }, paginacao({ total: r.total, limite: pag.limite, deslocamento: pag.deslocamento, aoMudar: (d) => { pag.deslocamento = d; carregar(); } })));
    } catch (e) { corpo.replaceChildren(erroTela(e)); }
  };
  await carregar();
  return {
    titulo: "Cidadãos",
    sub: "Pessoas cadastradas na plataforma.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" }, h("input", { class: "entrada", placeholder: "Buscar por nome ou e-mail…", style: { minWidth: "260px" }, oninput: debounce((e) => { busca.v = e.target.value.trim(); pag.deslocamento = 0; carregar(); }, 350) })),
      corpo),
  };
}, { titulo: "Cidadãos" });

// ---------------------------------------------------------------- auditoria
rota("admin/auditoria", ["admin"], async () => {
  const pag = { limite: 30, deslocamento: 0 };
  const f = { busca: "", de: "", ate: "" };
  const corpo = h("div");
  const carregar = async () => {
    corpo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/admin/auditoria", { query: { busca: f.busca.length >= 2 ? f.busca : undefined, de: f.de || undefined, ate: f.ate || undefined, limite: pag.limite, deslocamento: pag.deslocamento } });
      corpo.replaceChildren(h("div", { class: "tabela-w" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Quando", "Quem", "Ação", "Em quê", "Detalhes"].map((t) => h("th", {}, t)))),
        h("tbody", {}, r.itens.length ? r.itens.map((a) => h("tr", {},
          h("td", {}, fmtData(a.criado_em)),
          h("td", {}, a.nome ? `${a.nome} (${ROTULO_PAPEL[a.papel]})` : "Sistema"),
          h("td", {}, a.acao.replaceAll("_", " ")),
          h("td", {}, a.entidade_afetada ? `${a.entidade_afetada} ${a.id_registro_afetado ?? ""}` : "—"),
          h("td", {}, a.detalhes ? Object.entries(a.detalhes).map(([k, v]) => `${k}: ${v}`).join("; ") : "—"))) : h("tr", {}, h("td", { colspan: 5 }, vazio("Nenhum registro.", "list")))))),
        paginacao({ total: r.total, limite: pag.limite, deslocamento: pag.deslocamento, aoMudar: (d) => { pag.deslocamento = d; carregar(); } }));
    } catch (e) { corpo.replaceChildren(erroTela(e)); }
  };
  const mudar = (k, v) => { f[k] = v; pag.deslocamento = 0; carregar(); };
  await carregar();
  return {
    titulo: "Auditoria",
    sub: "Quem fez o quê na plataforma.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" },
        h("input", { class: "entrada", placeholder: "Nome ou e-mail de quem fez…", oninput: debounce((e) => mudar("busca", e.target.value.trim()), 350) }),
        h("input", { class: "entrada", type: "date", "aria-label": "De", onchange: (e) => mudar("de", e.target.value) }),
        h("input", { class: "entrada", type: "date", "aria-label": "Até", onchange: (e) => mudar("ate", e.target.value) })),
      corpo),
  };
}, { titulo: "Auditoria" });

// ---------------------------------------------------------------- monitoramento (ocorrências de todas as cidades)
rota("admin/monitoramento", ["admin"], async () => telaListaOcorrencias("Monitoramento de Ocorrências", "Acompanhe as ocorrências da cidade selecionada no topo, com filtros por tipo, gravidade e status."), { titulo: "Monitoramento de Ocorrências" });

// ---------------------------------------------------------------- tipos de ocorrência
async function atualizarTiposAtivos() {
  try { estado.tipos = await api("GET", "/ocorrencias/tipos", { semAuth: true }); }
  catch (e) { console.error("O catálogo de tipos ativos não foi atualizado.", e); }
}

function formTipo(t) {
  const codigo = h("input", { class: "entrada", value: t ? t.codigo : "", placeholder: "ex.: bueiro", pattern: "^[a-z][a-z0-9_]{1,19}$", disabled: !!t, required: true });
  const nome = h("input", { class: "entrada", value: t ? t.nome : "", minlength: 2, maxlength: 60, required: true });
  const grav = h("input", { type: "checkbox", checked: t ? t.usa_gravidade : false, disabled: !!t });
  const ordem = h("input", { class: "entrada", type: "number", min: 0, max: 10000, value: t ? t.ordem : 100 });
  const cats = h("textarea", { class: "entrada", placeholder: "uma categoria por linha, ex.: calcada_danificada", style: { minHeight: "90px" } }, (t && t.categorias || []).join("\n"));
  const erro = h("p", { class: "erro-campo" });
  const corpo = h("div", { class: "form" },
    campo("Código (minúsculas)", codigo, t ? "O código não pode ser alterado." : null),
    campo("Nome exibido", nome),
    h("label", { class: "check" }, grav, "Usa gravidade (leve, moderado, grave)"),
    campo("Ordem", ordem),
    campo("Categorias (opcional)", cats, "Use para tipos com subcategorias, como acessibilidade."),
    erro);
  return {
    corpo,
    dados: () => ({
      nome: nome.value.trim(),
      ordem: Number(ordem.value || 100),
      categorias: cats.value.split("\n").map((s) => s.trim()).filter(Boolean),
      ...(t ? {} : { codigo: codigo.value.trim(), usa_gravidade: grav.checked }),
    }),
    erro,
  };
}

rota("admin/tipos", ["admin"], async () => {
  const tipos = await api("GET", "/admin/tipos");
  const abrir = (t) => {
    const f = formTipo(t);
    modal({
      titulo: t ? `Editar ${t.nome}` : "Novo tipo de ocorrência",
      corpo: f.corpo,
      acoes: [{ texto: "Cancelar", classe: "btn-sec" }, {
        texto: "Salvar", classe: "btn-pri",
        onclick: async () => {
          try {
            if (t) await api("PATCH", `/admin/tipos/${t.codigo}`, { corpo: f.dados() });
            else await api("POST", "/admin/tipos", { corpo: f.dados() });
            await atualizarTiposAtivos();
            toast("Tipo salvo.");
            renderRota();
          } catch (e) { f.erro.textContent = e.message; return false; }
        },
      }],
    });
  };
  const alternar = async (t, ativo, controle) => {
    controle.disabled = true;
    try { await api("PATCH", `/admin/tipos/${t.codigo}`, { corpo: { ativo } }); await atualizarTiposAtivos(); toast(ativo ? "Tipo ativado." : "Tipo desativado."); renderRota(); }
    catch (e) { controle.checked = t.ativo; toast(e.message, "erro"); }
    finally { controle.disabled = false; }
  };
  return {
    titulo: "Tipos de Ocorrência",
    sub: "Catálogo de problemas que os cidadãos podem registrar.",
    acoes: [h("button", { class: "btn btn-pri", onclick: () => abrir(null), html: ic("plus", 18) + "<span>Novo tipo</span>" })],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "tabela-w" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Ordem", "Código", "Nome", "Gravidade", "Categorias", "Ocorrências", "Ativo", "Ações"].map((t) => h("th", {}, t)))),
        h("tbody", {}, tipos.map((t) => h("tr", {},
          h("td", {}, t.ordem), h("td", {}, h("code", {}, t.codigo)), h("td", {}, h("b", {}, t.nome)),
          h("td", {}, t.usa_gravidade ? "Sim" : "Não"),
          h("td", {}, (t.categorias || []).length ? h("div", { class: "linha" }, t.categorias.map((c) => h("span", { class: "tag" }, ROTULO_CATEGORIA[c] || c))) : "—"),
          h("td", {}, fmtNum(t.ocorrencias)),
          h("td", {}, h("label", { class: "switch" }, h("input", { type: "checkbox", checked: t.ativo, onchange: (e) => alternar(t, e.target.checked, e.target) }), h("span", {}))),
          h("td", {}, h("button", { class: "btn btn-sec btn-peq", onclick: () => abrir(t), html: ic("edit", 14) + "<span>Editar</span>" }))))))),
    ),
  };
}, { titulo: "Tipos de Ocorrência" });
