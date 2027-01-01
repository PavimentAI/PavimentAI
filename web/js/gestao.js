// Gestão municipal (gestor e admin): dashboard, ocorrências, triagem da IA, mapa, sinalizações, estatísticas e alertas.

const COR_TIPO = { buraco: "#d9453d", acessibilidade: "#f6c744" };
const ROTULO_TIPO_CURTO = (t) => nomeTipo(t, estado.tipos);

const ROTULO_CLASSE = { buraco: "Buraco", pothole: "Buraco" };
const rotuloClasse = (c) => (c ? ROTULO_CLASSE[String(c).toLowerCase()] || c : "Classe não informada");

function gravBadge(g) {
  if (!g) return badge("Sem classificação", "cinza");
  const [txt, cor] = ROTULO_GRAV[g] || [g, "cinza"];
  return badge(txt, cor);
}
function statusBadge(o) {
  const [txt, cor] = situacaoGestao(o);
  return badge(txt, cor);
}
function anel(valor, cor = "#f6c744") {
  const r = 40, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, valor));
  return h("div", { class: "gauge" },
    h("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" },
      h("circle", { cx: 50, cy: 50, r, fill: "none", stroke: "#e7e4dc", "stroke-width": 9 }),
      h("circle", { cx: 50, cy: 50, r, fill: "none", stroke: cor, "stroke-width": 9, "stroke-linecap": "round", "stroke-dasharray": `${(c * p) / 100} ${c}` })),
    h("b", {}, fmtPct(p)));
}

async function analisarSinalizacao(id, resultado, aposSucesso) {
  try {
    await api("POST", `/gestao/sinalizacoes/${id}/analisar`, { corpo: { resultado } });
    toast(resultado === "aceita" ? "Aviso aceito." : "Aviso rejeitado.");
    aposSucesso();
  } catch (e) {
    toast(e.message, "erro");
  }
}

// ---------------------------------------------------------------- dashboard
rota("gestao", ["gestor", "admin"], async () => {
  const [res, triagem, recentes] = await Promise.all([
    api("GET", "/gestao/resumo", { query: comArea() }),
    api("GET", "/gestao/triagem", { query: comArea({ limite: 1 }) }),
    api("GET", "/gestao/ocorrencias", { query: comArea({ status: "todas", ordenar: "recentes", limite: 5 }) }),
  ]);
  const ps = res.por_status;
  const total = Object.values(ps).reduce((a, b) => a + b, 0);
  const abertas = ps.aberta || 0, resolvidas = ps.resolvida || 0, descartadas = ps.descartada || 0;
  const kpi = (cls, icone, valor, rot) => h("div", { class: "kpi " + cls },
    h("span", { html: ic(icone, 24) }), h("div", { class: "valor" }, fmtNum(valor)), h("div", { class: "rotulo" }, rot));

  // tipo de problema (abertas)
  const porTipo = {};
  res.abertas_por_tipo_e_gravidade.forEach((x) => { porTipo[x.tipo] = (porTipo[x.tipo] || 0) + x.n; });
  const somaTipos = Object.values(porTipo).reduce((a, b) => a + b, 0) || 1;
  const cores = ["#f6c744", "#1d1d1b", "#8a7a3a", "#bdb7a6"];
  let acumulado = 0;
  const segmentos = Object.entries(porTipo).map(([t, n], i) => {
    const ini = acumulado; acumulado += (n / somaTipos) * 100;
    return { t, n, pct: (n / somaTipos) * 100, ini, cor: cores[i % cores.length] };
  });
  const donut = h("div", { class: "donut" },
    h("svg", { viewBox: "0 0 100 100", width: 170, height: 170, style: { transform: "rotate(-90deg)" } },
      h("circle", { cx: 50, cy: 50, r: 40, fill: "none", stroke: "#e7e4dc", "stroke-width": 18 }),
      segmentos.map((s) => h("circle", { cx: 50, cy: 50, r: 40, fill: "none", stroke: s.cor, "stroke-width": 18, "stroke-dasharray": `${(s.pct * 2.513) / 1} ${251.3}`, "stroke-dashoffset": `${-(s.ini * 2.513)}` }))),
    h("div", { class: "centro" }, h("b", {}, fmtNum(abertas)), h("span", { class: "muted", style: { fontSize: "12px" } }, "Abertas")));

  const grav = { leve: 0, moderado: 0, grave: 0, sem: 0 };
  res.abertas_por_tipo_e_gravidade.forEach((x) => { grav[x.gravidade || "sem"] = (grav[x.gravidade || "sem"] || 0) + x.n; });
  const maxG = Math.max(1, ...Object.values(grav));
  const barras = h("div", { class: "grafico-barras" }, [["leve", "Baixa", "#3f9d4f"], ["moderado", "Média", "#f6c744"], ["grave", "Alta", "#d9453d"], ["sem", "Sem classif.", "#bdb7a6"]].map(([k, t, cor]) =>
    h("div", { class: "col" },
      h("div", { style: { width: "100%", maxWidth: "56px", height: `${(grav[k] / maxG) * 180}px`, background: cor, borderRadius: "8px 8px 0 0", minHeight: "2px" } }),
      h("b", {}, fmtNum(grav[k])), h("small", {}, t))));

  const mapaCard = mapaPainel({
    idArea: comArea().id_area || sessao.usuario.id_area_gestao || estado.idArea,
    verificacao: "todas",
    aoClicar: (f) => { location.hash = "#/gestao/ocorrencia/" + f.properties.id_ocorrencia; },
  });

  const tabela = h("div", { class: "tabela-w compacta" }, h("table", {},
    h("thead", {}, h("tr", {}, ["Código", "Tipo", "Registro", "Gravidade", "Status"].map((t) => h("th", {}, t)))),
    h("tbody", {}, recentes.itens.map((o) => h("tr", { class: "clicavel", onclick: () => { location.hash = "#/gestao/ocorrencia/" + o.id_ocorrencia; } },
      h("td", {}, h("b", {}, "#" + o.id_ocorrencia)),
      h("td", {}, h("span", { class: "linha" }, h("span", { html: iconeTipo(o.tipo, 16) }), h("span", {}, ROTULO_TIPO_CURTO(o.tipo)))),
      h("td", {}, fmtData(o.criado_em)),
      h("td", {}, gravBadge(o.gravidade)),
      h("td", {}, statusBadge(o)))))));

  const urgentes = await api("GET", "/gestao/ocorrencias", { query: comArea({ status: "aberta", ordenar: "prioridade", limite: 5 }) });
  const primeiro = h("div", { class: "cartao", style: { gridColumn: "1 / -1" } },
    h("h3", { html: ic("alert", 20) + "<span>O que resolver primeiro</span>" }),
    h("p", { class: "ajuda" }, "Pontuação de 0 a 100: gravidade, dias esperando, buracos próximos e certeza da IA."),
    urgentes.itens.length ? h("div", { class: "lista" }, urgentes.itens.map((o, i) => h("div", { class: "item", onclick: () => { location.hash = "#/gestao/ocorrencia/" + o.id_ocorrencia; } },
      h("b", {}, `${i + 1}º`),
      h("div", { class: "corpo" },
        h("div", { class: "titulo" }, `#${o.id_ocorrencia} · ${ROTULO_TIPO_CURTO(o.tipo)}`),
        h("div", { class: "sub" }, `${o.pontuacao} pontos · desde ${fmtData(o.criado_em, true)} · ${o.vizinhas} por perto`)),
      gravBadge(o.gravidade)))) : vazio("Nenhuma ocorrência aberta.", "check"),
    h("button", { class: "btn btn-sec", style: { marginTop: "12px" }, onclick: async () => {
      try {
        const texto = await api("GET", "/gestao/relatorio.csv", { query: comArea({ status: "todas" }) });
        const url = URL.createObjectURL(new Blob(["\ufeff", texto], { type: "text/csv;charset=utf-8" }));
        const a = h("a", { href: url, download: "relatorio_pavimentai.csv" });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (e) { toast(e.message, "erro"); }
    } }, "Exportar relatório (CSV)"));

  return {
    titulo: `Olá, ${sessao.usuario.nome.split(/\s+/)[0]}! 👋`,
    sub: `Acompanhe e gerencie as ocorrências de infraestrutura urbana de ${nomeCidade(idAreaAtual())}.`,
    acoes: [h("a", { class: "btn btn-pri", href: "#/gestao/estatisticas", html: ic("chart", 18) + "<span>Ver relatório completo</span>" })],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "grade g4", style: { gridTemplateColumns: "repeat(5,minmax(0,1fr))" } },
        kpi("escuro", "alert", total, "Total de ocorrências"),
        kpi("amarelo", "alert", abertas, "Abertas"),
        kpi("claro", "search", triagem.total, "Em triagem da IA"),
        kpi("cinza", "check", resolvidas, "Resolvidas"),
        kpi("cinza", "trash", descartadas, "Descartadas")),
      h("div", { class: "grade g-tudo", style: { alignItems: "start" } },
        primeiro,
        h("div", { class: "cartao" }, h("h3", { html: ic("chart", 20) + "<span>Abertas por gravidade</span>" }), barras),
        h("div", { class: "cartao" }, h("h3", { html: ic("layers", 20) + "<span>Tipos de problema</span>" }),
          donut,
          h("div", { class: "legenda-lista", style: { marginTop: "12px" } }, segmentos.map((s) => h("div", { class: "l" }, h("i", { style: { background: s.cor } }), ROTULO_TIPO_CURTO(s.t), h("b", {}, fmtPct(s.pct)))))),
        h("div", { class: "cartao", style: { padding: "10px" } }, h("h3", { style: { padding: "8px 10px 0" }, html: ic("pin", 20) + "<span>Mapa de ocorrências</span>" }), mapaCard.el),
        h("div", { class: "cartao" }, h("h3", { html: ic("gear", 20) + "<span>Indicadores</span>" }),
          h("div", { class: "grade g3", style: { gap: "10px" } },
            h("div", { style: { textAlign: "center" } }, anel(total ? (resolvidas / total) * 100 : 0, "#3f9d4f"), h("p", { class: "ajuda" }, "Resolvidas")),
            h("div", { style: { textAlign: "center" } }, anel(total ? (abertas / total) * 100 : 0, "#f6c744"), h("p", { class: "ajuda" }, "Abertas")),
            h("div", { style: { textAlign: "center" } }, anel(total ? (descartadas / total) * 100 : 0, "#8a8a82"), h("p", { class: "ajuda" }, "Descartadas"))),
          h("div", { class: "alerta-card", style: { marginTop: "14px" } }, h("span", { html: ic("alert", 18) }), h("div", {}, h("b", {}, `${fmtNum(res.sinalizacoes_pendentes)} sinalização(ões) para analisar`), h("div", { class: "ajuda" }, `${fmtNum(res.triagem_pendente)} foto(s) aguardando a triagem da IA.`)))),
        h("div", { class: "cartao", style: { gridColumn: "1 / -1" } },
          h("div", { class: "linha-topo" }, h("h3", { html: ic("clock", 20) + "<span>Ocorrências recentes</span>" }), h("a", { href: "#/gestao/ocorrencias" }, "Ver todas →")),
          tabela)),
    ),
  };
}, { titulo: "Dashboard" });

// ---------------------------------------------------------------- lista de ocorrências (gestão e admin)
function telaListaOcorrencias(tituloPagina, subPagina) {
  const f = { status: "aberta", tipo: "", gravidade: "", ordenar: "prioridade", busca: "" };
  const pag = { limite: 10, deslocamento: 0 };
  const tipos = estado.tipos.length ? estado.tipos : [
    { codigo: "buraco", nome: "Buraco" },
    { codigo: "acessibilidade", nome: "Acessibilidade" },
  ];
  const corpo = h("div");
  const selecionadas = new Map();
  const selecaoTexto = h("span", { class: "muted" }, "Nenhuma ocorrência selecionada nesta página.");
  const selStatusLote = h("select", { class: "entrada", "aria-label": "Novo status para as ocorrências selecionadas" },
    h("option", { value: "" }, "Escolha o novo status"),
    h("option", { value: "aberta" }, "Reabrir"),
    h("option", { value: "resolvida" }, "Marcar como resolvida"),
    h("option", { value: "descartada" }, "Descartar"));
  const btnAplicarLote = h("button", { class: "btn btn-pri", disabled: true, onclick: async () => {
    const novoStatus = selStatusLote.value;
    if (!novoStatus) { toast("Escolha o status para atualizar.", "erro"); return; }
    if (!selecionadas.size) { toast("Selecione ao menos uma ocorrência.", "erro"); return; }
    const invalidas = Array.from(selecionadas.entries()).filter(([, atual]) =>
      atual !== novoStatus && atual !== "aberta" && novoStatus !== "aberta");
    if (invalidas.length) {
      toast("Para resolver ou descartar em lote, selecione apenas ocorrências abertas.", "erro");
      return;
    }
    const pendentes = Array.from(selecionadas.entries()).filter(([, atual]) => atual !== novoStatus);
    if (!pendentes.length) { toast("As ocorrências selecionadas já estão nesse status.", "erro"); return; }
    const aplicar = async (justificativa) => {
      const falhas = [];
      let atualizadas = 0;
      for (const [id] of pendentes) {
        try {
          await api("POST", `/gestao/ocorrencias/${id}/status`, {
            corpo: { status: novoStatus, ...(novoStatus === "aberta" ? { justificativa: "Reaberta pela gestão" } : {}), ...(justificativa ? { justificativa } : {}) },
          });
          atualizadas++;
        } catch (e) {
          falhas.push(`#${id}: ${e.message}`);
        }
      }
      selecionadas.clear();
      selStatusLote.value = "";
      toast(falhas.length
        ? `${atualizadas} atualizada(s); falha(s): ${falhas.join("; ")}`
        : `${atualizadas} ocorrência(s) atualizada(s).`, falhas.length ? "erro" : "ok");
      recarregar();
    };
    if (novoStatus === "descartada") {
      const justificativa = h("textarea", { class: "entrada", maxlength: 1000, placeholder: "Motivo do descarte (mínimo de 5 letras)" });
      modal({
        titulo: `Descartar ${pendentes.length} ocorrência(s)?`,
        corpo: h("div", { class: "campo" }, h("label", {}, "Motivo"), justificativa),
        acoes: [
          { texto: "Cancelar", classe: "btn-sec" },
          { texto: "Descartar", classe: "btn-perigo", onclick: async () => {
            if (justificativa.value.trim().length < 5) { toast("Explique o motivo do descarte (mínimo de 5 letras).", "erro"); return false; }
            await aplicar(justificativa.value.trim());
          } },
        ],
      });
    } else {
      await aplicar();
    }
  } }, "Aplicar");
  const barraLote = h("div", { class: "linha", style: { justifyContent: "space-between", margin: "10px 0", flexWrap: "wrap" } },
    selecaoTexto,
    h("div", { class: "linha", style: { flexWrap: "wrap" } }, selStatusLote, btnAplicarLote));
  const chipsSt = [["aberta", "Abertas"], ["resolvida", "Resolvidas"], ["descartada", "Descartadas"], ["duplicada", "Duplicadas"], ["todas", "Todas"]];
  const recarregar = async () => {
    selecionadas.clear();
    selecaoTexto.textContent = "Nenhuma ocorrência selecionada nesta página.";
    btnAplicarLote.disabled = true;
    corpo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/gestao/ocorrencias", { query: comArea(f.busca
        ? { codigo: f.busca, status: "todas", limite: pag.limite, deslocamento: 0 } // o código vale para qualquer página e status
        : { status: f.status, tipo: f.tipo, gravidade: f.gravidade, ordenar: f.ordenar, limite: pag.limite, deslocamento: pag.deslocamento }) });
      const itens = r.itens;
      corpo.replaceChildren(
        h("div", { class: "tabela-w" }, h("table", {},
          h("thead", {}, h("tr", {},
            h("th", { style: { width: "40px" } }, h("input", { type: "checkbox", "aria-label": "Selecionar todas nesta página", onchange: (e) => {
              selecionadas.clear();
              if (e.target.checked) itens.forEach((o) => selecionadas.set(o.id_ocorrencia, o.status));
              corpo.querySelectorAll("tbody input[type=checkbox]").forEach((caixa) => { caixa.checked = e.target.checked; });
              selecaoTexto.textContent = `${selecionadas.size} ocorrência(s) selecionada(s) nesta página.`;
              btnAplicarLote.disabled = !selecionadas.size;
            } })),
            ["Código", "Tipo", "Localização", "Registro", "Gravidade", "Status", "Ações"].map((t) => h("th", {}, t)))),
          h("tbody", {}, itens.length ? itens.map((o) => h("tr", {},
            h("td", {}, h("input", { type: "checkbox", "aria-label": `Selecionar ocorrência #${o.id_ocorrencia}`, onchange: (e) => {
              if (e.target.checked) selecionadas.set(o.id_ocorrencia, o.status);
              else selecionadas.delete(o.id_ocorrencia);
              selecaoTexto.textContent = `${selecionadas.size} ocorrência(s) selecionada(s) nesta página.`;
              btnAplicarLote.disabled = !selecionadas.size;
              const caixas = corpo.querySelectorAll("tbody input[type=checkbox]");
              const tudo = corpo.querySelector("thead input[type=checkbox]");
              if (tudo) tudo.checked = caixas.length > 0 && Array.from(caixas).every((caixa) => caixa.checked);
            } })),
            h("td", {}, h("b", {}, "#" + o.id_ocorrencia)),
            h("td", {}, h("span", { class: "linha" }, h("span", { html: iconeTipo(o.tipo, 16) }), h("span", {}, nomeTipo(o.tipo, tipos)))),
            h("td", {}, `${o.latitude.toFixed(5)}, ${o.longitude.toFixed(5)}`, o.qtd_fotos ? h("div", { class: "ajuda" }, `${o.qtd_fotos} foto(s)`) : null),
            h("td", {}, fmtData(o.criado_em)),
            h("td", {}, gravBadge(o.gravidade)),
            h("td", {}, statusBadge(o)),
            h("td", {}, h("a", { class: "btn btn-pre btn-peq", href: "#/gestao/ocorrencia/" + o.id_ocorrencia, "aria-label": "Ver ocorrência", html: ic("eye", 15) })))) : h("tr", {}, h("td", { colspan: 8 }, vazio("Nenhuma ocorrência com esses filtros.", "list")))))),
        h("div", { class: "tabela-w", style: { background: "transparent", boxShadow: "none", marginTop: "-16px" } },
          paginacao({ total: r.total, limite: pag.limite, deslocamento: pag.deslocamento, aoMudar: (d) => { pag.deslocamento = d; recarregar(); } })));
    } catch (e) { corpo.replaceChildren(erroTela(e)); }
  };
  const selTipo = h("select", { class: "entrada", onchange: (e) => { f.tipo = e.target.value; pag.deslocamento = 0; recarregar(); } },
    h("option", { value: "" }, "Todos os tipos"),
    tipos.map((t) => h("option", { value: t.codigo }, t.nome)));
  const selGrav = h("select", { class: "entrada", onchange: (e) => { f.gravidade = e.target.value; pag.deslocamento = 0; recarregar(); } },
    h("option", { value: "" }, "Todas as gravidades"), h("option", { value: "leve" }, "Baixa"), h("option", { value: "moderado" }, "Média"), h("option", { value: "grave" }, "Alta"));
  const selOrd = h("select", { class: "entrada", onchange: (e) => { f.ordenar = e.target.value; pag.deslocamento = 0; recarregar(); } },
    h("option", { value: "prioridade" }, "Prioridade"), h("option", { value: "recentes" }, "Mais recentes"), h("option", { value: "antigas" }, "Mais antigas"));
  const busca = h("input", { class: "entrada", placeholder: "Buscar por código (ex.: 282823)", style: { minWidth: "240px" }, oninput: debounce((e) => { f.busca = e.target.value.replace(/\D/g, "").slice(0, 18); pag.deslocamento = 0; recarregar(); }, 350) });
  const chips = h("div", { class: "filtros" }, chipsSt.map(([v, t]) => h("button", { class: "chip " + (f.status === v ? "ativo" : ""), "data-st": v, onclick: () => { f.status = v; pag.deslocamento = 0; document.querySelectorAll("[data-st]").forEach((c) => c.classList.toggle("ativo", c.dataset.st === v)); recarregar(); } }, t)));
  recarregar();
  return {
    titulo: tituloPagina,
    sub: subPagina,
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" }, busca, selTipo, selGrav, selOrd),
      chips,
      barraLote,
      corpo),
  };
}
rota("gestao/ocorrencias", ["gestor", "admin"], async () => telaListaOcorrencias("Ocorrências", "Gerencie todas as ocorrências registradas no município."), { titulo: "Ocorrências" });

// ---------------------------------------------------------------- detalhe da ocorrência (gestão)
rota("gestao/ocorrencia/:id", ["gestor", "admin"], async (p) => {
  const id = Number(p.id);
  const o = await api("GET", `/gestao/ocorrencias/${id}`);
  const fotosImg = await Promise.all((o.fotos || []).map(async (f) => ({ ...f, src: await imagemUrl(f.url).catch(() => null) })));
  const [rot, cor] = situacaoGestao(o);

  const btnVoltar = h("a", { class: "btn btn-fan", href: "#/gestao/ocorrencias", html: ic("arrow-left", 16) + "<span>Voltar para Ocorrências</span>" });

  const cabec = h("div", { class: "grade g4", style: { gridTemplateColumns: "repeat(4,minmax(0,1fr))" } },
    h("div", { class: "cartao" }, h("div", { class: "rotulo-campo" }, "Tipo de problema"), h("div", { class: "linha", style: { marginTop: "6px" } }, h("span", { html: iconeTipo(o.tipo, 22) }), h("b", {}, ROTULO_TIPO_CURTO(o.tipo)))),
    h("div", { class: "cartao" }, h("div", { class: "rotulo-campo" }, "Gravidade"), h("div", { style: { marginTop: "6px" } }, gravBadge(o.gravidade)), o.gravidade && !o.gravidade_verificada ? h("div", { class: "ajuda" }, "Ainda não verificada pela gestão") : null),
    h("div", { class: "cartao" }, h("div", { class: "rotulo-campo" }, "Data do registro"), h("b", { style: { display: "block", marginTop: "6px" } }, fmtData(o.criado_em))),
    h("div", { class: "cartao" }, h("div", { class: "rotulo-campo" }, "Status"), h("div", { style: { marginTop: "6px" } }, badge(rot, cor))));

  // ---- ações
  const motivoBox = h("textarea", { class: "entrada", placeholder: "Informe o motivo (mínimo de 5 letras)…", style: { minHeight: "70px" } });
  const acoesStatus = async (novo, extra = {}) => {
    try {
      await api("POST", `/gestao/ocorrencias/${id}/status`, { corpo: { status: novo, ...extra } });
      toast("Status atualizado.");
      renderRota();
    } catch (e) { toast(e.message, "erro"); }
  };
  const enviarDepois = async (arquivo) => {
    const fd = new FormData();
    fd.append("arquivo", arquivo, arquivo.name || "depois.jpg");
    fd.append("fonte", "galeria");
    fd.append("momento", "depois");
    await api("POST", `/ocorrencias/${id}/fotos`, { arquivo: fd });
  };
  const confirmarResolucao = (extra = {}) => {
    const foto = h("input", { class: "entrada", type: "file", accept: "image/*" });
    modal({
      titulo: `Resolver a ocorrência #${id}?`,
      corpo: h("div", { class: "form" }, h("p", {}, "Confirme que o serviço foi feito."), campo("Foto do depois (opcional)", foto)),
      acoes: [
        { texto: "Cancelar", classe: "btn-sec" },
        { texto: "Confirmar resolução", classe: "btn-pri", onclick: async () => {
          try { await api("POST", `/gestao/ocorrencias/${id}/status`, { corpo: { status: "resolvida", ...extra } }); }
          catch (e) { toast(e.message, "erro"); return false; }
          try { if (foto.files[0]) await enviarDepois(foto.files[0]); toast("Ocorrência resolvida."); }
          catch (e) { toast("Resolvida, mas a foto não foi enviada: " + e.message, "erro"); }
          renderRota();
        } },
      ],
    });
  };
  const inpDepois = h("input", { class: "sr", type: "file", accept: "image/*", onchange: async (e) => {
    if (!e.target.files[0]) return;
    try { await enviarDepois(e.target.files[0]); toast("Foto do depois enviada."); renderRota(); }
    catch (x) { toast(x.message, "erro"); }
  } });
  const btnDepois = o.status === "resolvida" ? h("label", { class: "btn btn-sec btn-bloco", html: ic("camera", 18) + "<span>Adicionar foto do depois</span>" }, inpDepois) : null;
  const btnSuspender = o.id_usuario_criador && sessao.papel === "gestor" ? h("button", { class: "btn btn-perigo btn-bloco", onclick: () => {
    const motivo = h("textarea", { class: "entrada", maxlength: 1000, placeholder: "Motivo (mínimo de 10 letras)" });
    modal({
      titulo: `Suspender a conta de ${o.criador_nome}?`,
      corpo: h("div", { class: "form" }, h("p", {}, "A pessoa perde o acesso até um recurso ser aceito ou o administrador reativar."), campo("Motivo", motivo)),
      acoes: [
        { texto: "Cancelar", classe: "btn-sec" },
        { texto: "Suspender conta", classe: "btn-pri", onclick: async () => {
          try { await api("POST", `/gestao/usuarios/${o.id_usuario_criador}/suspender`, { corpo: { motivo: motivo.value.trim() } }); toast("Conta suspensa."); }
          catch (e) { toast(e.message, "erro"); return false; }
        } },
      ],
    });
  }, html: ic("alert", 18) + "<span>Suspender quem registrou</span>" }) : null;
  const btnResolver = h("button", { class: "btn btn-pre btn-bloco", disabled: o.status === "resolvida", onclick: () => confirmarResolucao(), html: ic("check", 18) + "<span>Marcar como Resolvida</span>" });
  const btnDescartar = h("button", { class: "btn btn-perigo btn-bloco", disabled: o.status === "descartada", onclick: () => {
    if (motivoBox.value.trim().length < 5) { toast("Explique o motivo do descarte (mínimo de 5 letras).", "erro"); return; }
    acoesStatus("descartada", { justificativa: motivoBox.value.trim() });
  }, html: ic("trash", 18) + "<span>Descartar Ocorrência</span>" });

  const selStatus = h("select", { class: "entrada" },
    [["aberta", "Aberta (reabrir)"], ["resolvida", "Resolvida"], ["descartada", "Descartada"], ["duplicada", "Duplicada"]].map(([v, t]) => h("option", { value: v, selected: v === o.status }, t)));
  const inpPrincipal = h("input", { class: "entrada", type: "number", min: 1, placeholder: "Nº da ocorrência principal (só para duplicada)" });
  const selGravV = h("select", { class: "entrada" }, h("option", { value: "" }, "Manter gravidade"), h("option", { value: "leve" }, "Baixa"), h("option", { value: "moderado" }, "Média"), h("option", { value: "grave" }, "Alta"));
  const btnAtualizar = h("button", { class: "btn btn-sec btn-bloco", onclick: () => {
    const v = selStatus.value;
    const corpo = {};
    if (v === "duplicada") { if (!inpPrincipal.value) { toast("Informe a ocorrência principal.", "erro"); return; } corpo.id_ocorrencia_principal = Number(inpPrincipal.value); }
    if (v === "descartada") { if (motivoBox.value.trim().length < 5) { toast("Explique o motivo do descarte.", "erro"); return; } corpo.justificativa = motivoBox.value.trim(); }
    if (v === "aberta" && o.status !== "aberta") corpo.justificativa = "Reaberta pela gestão";
    if (selGravV.value) corpo.gravidade_verificada = selGravV.value;
    if (v === "resolvida" && o.status !== "resolvida") confirmarResolucao(corpo);
    else acoesStatus(v, corpo);
  }, html: ic("refresh", 18) + "<span>Atualizar Status</span>" });

  // ---- triagem pendente (IA em dúvida)
  let blocoTriagem = null;
  if (o.situacao_ia === "triagem" && !o.triagem_decisao) {
    const motivoRec = h("input", { class: "entrada", placeholder: "Motivo da recusa (mínimo de 5 letras)" });
    const gravAp = h("select", { class: "entrada" }, h("option", { value: "leve" }, "Baixa"), h("option", { value: "moderado" }, "Média"), h("option", { value: "grave" }, "Alta"));
    blocoTriagem = h("div", { class: "alerta-card", style: { flexDirection: "column" } },
      h("b", {}, "Triagem da IA: a IA ficou na dúvida ou a foto veio da galeria."),
      h("div", { class: "grade g2", style: { gap: "10px", width: "100%" } },
        h("div", { class: "campo" }, h("label", {}, "Gravidade ao aprovar"), gravAp),
        h("div", { class: "campo" }, h("label", {}, "Motivo da recusa"), motivoRec)),
      h("div", { class: "linha" },
        h("button", { class: "btn btn-pri", onclick: async () => {
          try { await api("POST", `/gestao/ocorrencias/${id}/triagem`, { corpo: { decisao: "aprovada", gravidade_verificada: gravAp.value } }); toast("Ocorrência aprovada e publicada no mapa."); renderRota(); }
          catch (e) { toast(e.message, "erro"); }
        }, html: ic("check", 16) + "<span>Aprovar</span>" }),
        h("button", { class: "btn btn-perigo", onclick: async () => {
          try { await api("POST", `/gestao/ocorrencias/${id}/triagem`, { corpo: { decisao: "recusada", motivo: motivoRec.value.trim() } }); toast("Foto recusada."); renderRota(); }
          catch (e) { toast(e.message, "erro"); }
        }, html: ic("x", 16) + "<span>Recusar</span>" })));
  }

  // ---- sinalizações desta ocorrência
  const sinais = o.sinalizacoes || [];
  const blocoSinais = sinais.length ? h("div", { class: "lista" }, sinais.map((s) => h("div", { class: "item", style: { cursor: "default" } },
    h("div", { class: "corpo" }, h("div", { class: "titulo" }, ROTULO_MOTIVO[s.motivo] || s.motivo), h("div", { class: "sub" }, s.descricao || "Sem descrição"), h("div", { class: "sub" }, fmtData(s.criada_em))),
    s.status_analise === "pendente" ? h("div", { class: "linha" },
      h("button", { class: "btn btn-pri btn-peq", onclick: () => analisarSinalizacao(s.id_sinalizacao, "aceita", renderRota) }, "Aceitar"),
      h("button", { class: "btn btn-sec btn-peq", onclick: () => analisarSinalizacao(s.id_sinalizacao, "rejeitada", renderRota) }, "Rejeitar")) : badge(s.status_analise === "aceita" ? "Aceita" : "Rejeitada", s.status_analise === "aceita" ? "verde" : "cinza")))) : h("p", { class: "muted" }, "Nenhuma sinalização.");

  // ---- fotos, detecções e histórico
  const galeria = fotosImg.length ? h("div", { class: "fotos" }, fotosImg.map((f, i) => f.src ? h("button", { class: "foto", style: { border: 0, padding: 0, cursor: "pointer" }, onclick: () => modal({ titulo: `Foto ${i + 1}`, corpo: h("img", { src: f.src, class: "card-foto-ampliada", alt: "" }) }) }, h("img", { src: f.src, alt: "" }), f.finalidade === "depois" ? badge("Depois", "verde") : null) : null)) : h("p", { class: "muted" }, "Nenhuma foto enviada.");
  const detec = (o.deteccoes_ia || []).map((d) => h("div", { class: "linha" }, h("span", {}, rotuloClasse(d.classe_detectada)), h("b", {}, d.confianca !== undefined ? fmtPct(d.confianca * 100) : "")));
  const hist = (o.historico || []).map((x) => h("div", { class: "ev" },
    h("div", { class: "bola on" }),
    h("div", { class: "txt" }, h("b", {}, fmtData(x.alterado_em)), h("span", { class: "muted" }, " — "), ROTULO_STATUS[x.status_novo] ? "Status: " + ROTULO_STATUS[x.status_novo] : (x.status_novo || "Atualização"), h("div", { class: "ajuda" }, `Por: ${x.por || "Sistema"}`),
      x.justificativa ? h("div", { class: "ajuda" }, `Motivo: ${x.justificativa}`) : null)));

  const mapaMini = h("div", { class: "mapa mapa-mini" });
  setTimeout(() => { const m = criarMapa(mapaMini, [o.latitude, o.longitude], 17); L.marker([o.latitude, o.longitude], { icon: pinIcone("amarelo", ic("pin", 16)) }).addTo(m); }, 0);

  return {
    titulo: "Detalhes da Ocorrência",
    sub: `Código #${o.id_ocorrencia}`,
    acoes: [btnVoltar],
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      cabec,
      blocoTriagem,
      h("div", { class: "grade g-tudo", style: { alignItems: "start" } },
        h("div", { class: "form", style: { gap: "16px" } },
          h("div", { class: "cartao" }, h("h3", { html: ic("camera", 20) + `<span>Fotos enviadas (${fotosImg.length})</span>` }), galeria,
            detec.length ? h("div", { class: "form", style: { gap: "6px", marginTop: "12px" } }, h("b", {}, "Resultado da IA"), detec) : null),
          h("div", { class: "grade g2" },
            h("div", { class: "cartao" }, h("h3", { html: ic("pin", 20) + "<span>Localização</span>" }), mapaMini, h("p", { class: "ajuda", style: { marginTop: "8px" } }, `${o.latitude.toFixed(6)}, ${o.longitude.toFixed(6)}`)),
            h("div", { class: "cartao" }, h("h3", { html: ic("info", 20) + "<span>Descrição do problema</span>" }), h("p", {}, o.descricao || "Sem descrição."), o.categoria ? h("div", { style: { marginTop: "10px" } }, h("span", { class: "tag" }, ROTULO_CATEGORIA[o.categoria] || o.categoria)) : null, h("div", { class: "ajuda", style: { marginTop: "10px" } }, `Canal: ${o.canal_registro === "app_cidadao" ? "App do cidadão" : "Painel de gestão"}`))),
          h("div", { class: "cartao" }, h("h3", { html: ic("clock", 20) + "<span>Histórico de atualizações</span>" }), hist.length ? h("div", { class: "linha-tempo" }, hist) : h("p", { class: "muted" }, "Sem histórico registrado.")),
          h("div", { class: "cartao" }, h("h3", { html: ic("alert", 20) + "<span>Sinalizações dos cidadãos</span>" }), blocoSinais)),
        h("div", { class: "form", style: { gap: "12px" } },
          h("div", { class: "cartao" }, h("h3", { html: ic("gear", 20) + "<span>Ações</span>" }),
            h("div", { class: "form", style: { gap: "10px" } },
              btnResolver,
              h("div", { class: "campo" }, h("label", {}, "Atualizar status"), selStatus, inpPrincipal, selGravV),
              btnAtualizar,
              h("div", { class: "campo" }, h("label", {}, "Motivo (descarte, reabertura ou duplicidade)"), motivoBox),
              btnDescartar, btnDepois, btnSuspender)),
          h("div", { class: "cartao" }, h("h3", { html: ic("info", 20) + "<span>Origem da ocorrência</span>" }),
            h("div", { class: "form", style: { gap: "6px" } }, h("span", { class: "muted" }, "Canal"), h("b", {}, o.canal_registro === "app_cidadao" ? "Cidadão (app)" : "Painel de gestão"), h("span", { class: "muted", style: { marginTop: "8px" } }, "Data do envio"), h("b", {}, fmtData(o.criado_em))))))),
  };
}, { titulo: "Detalhes da Ocorrência" });

// ---------------------------------------------------------------- triagem da IA
rota("gestao/triagem", ["gestor", "admin"], async () => {
  const pag = { limite: 20, deslocamento: 0 };
  const conteudo = h("div");
  const carregar = async () => {
    conteudo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/gestao/triagem", { query: comArea({ limite: pag.limite, deslocamento: pag.deslocamento }) });
      const lista = h("div", { class: "grade g2" });
      if (!r.itens.length) lista.replaceChildren(vazio("Nenhuma foto aguardando a triagem.", "camera"));
      for (const o of r.itens) {
        const det = await api("GET", `/gestao/ocorrencias/${o.id_ocorrencia}`).catch(() => null);
        const primeira = det && det.fotos && det.fotos[0] ? await imagemUrl(det.fotos[0].url).catch(() => null) : null;
        const motivo = h("input", { class: "entrada", placeholder: "Motivo da recusa (mín. 5 letras)" });
        const grav = h("select", { class: "entrada" }, h("option", { value: "leve" }, "Baixa"), h("option", { value: "moderado" }, "Média"), h("option", { value: "grave" }, "Alta"));
        grav.value = o.gravidade_ia || "moderado";
        lista.append(h("div", { class: "cartao", style: { display: "flex", flexDirection: "column", gap: "12px" } },
          primeira ? h("img", { src: primeira, alt: "", style: { width: "100%", height: "220px", objectFit: "cover", borderRadius: "14px" } }) : h("div", { style: { height: "220px", borderRadius: "14px", background: "#e7e4dc", display: "grid", placeItems: "center" }, html: ic("image", 36) }),
          h("div", { class: "linha", style: { justifyContent: "space-between" } }, h("b", {}, `#${o.id_ocorrencia} · ${ROTULO_TIPO_CURTO(o.tipo)}`), h("span", { class: "muted" }, fmtData(o.criado_em))),
          h("div", { class: "linha" }, badge(`Confiança da IA: ${o.confianca_ia !== null && o.confianca_ia !== undefined ? fmtPct(o.confianca_ia * 100) : "—"}`, "amarelo"), o.qtd_caixas ? badge(`${o.qtd_caixas} caixa(s)`, "cinza") : null),
          h("div", { class: "grade g2", style: { gap: "10px" } }, h("div", { class: "campo" }, h("label", {}, "Gravidade ao aprovar"), grav), h("div", { class: "campo" }, h("label", {}, "Motivo da recusa"), motivo)),
          h("div", { class: "linha" },
            h("button", { class: "btn btn-pri", onclick: async () => { try { await api("POST", `/gestao/ocorrencias/${o.id_ocorrencia}/triagem`, { corpo: { decisao: "aprovada", gravidade_verificada: grav.value } }); toast("Aprovada e publicada."); renderRota(); } catch (e) { toast(e.message, "erro"); } }, html: ic("check", 16) + "<span>Aprovar</span>" }),
            h("button", { class: "btn btn-perigo", onclick: async () => { try { await api("POST", `/gestao/ocorrencias/${o.id_ocorrencia}/triagem`, { corpo: { decisao: "recusada", motivo: motivo.value.trim() } }); toast("Recusada."); renderRota(); } catch (e) { toast(e.message, "erro"); } }, html: ic("x", 16) + "<span>Recusar</span>" }),
            h("a", { class: "btn btn-sec", href: "#/gestao/ocorrencia/" + o.id_ocorrencia, html: "<span>Detalhes</span>" }))));
      }
      conteudo.replaceChildren(
        h("div", { class: "muted", style: { marginBottom: "12px" } }, `${fmtNum(r.total)} foto(s) aguardando decisão`),
        lista,
        h("div", { class: "tabela-w", style: { marginTop: "14px" } },
          paginacao({ total: r.total, limite: pag.limite, deslocamento: pag.deslocamento, aoMudar: (d) => { pag.deslocamento = d; carregar(); } })));
    } catch (e) {
      conteudo.replaceChildren(erroTela(e));
    }
  };
  await carregar();
  return {
    titulo: "Triagem da IA",
    sub: "Fotos em que a IA ficou na dúvida ou que vieram da galeria. Aprove ou recuse cada uma.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } }, conteudo),
  };
}, { titulo: "Triagem da IA" });

// ---------------------------------------------------------------- mapa inteligente
rota("gestao/mapa", ["gestor", "admin"], async () => {
  const tipo = { v: "" };
  const st = { v: "aberta" };
  const resumo = h("div", { class: "cartao", style: { padding: "16px 18px" } });
  const detalhe = h("div", { class: "cartao" }, h("h3", {}, "Detalhes da Ocorrência"), h("p", { class: "muted" }, "Toque em um marcador para ver a ocorrência."));
  let mc;
  mc = mapaPainel({
    idArea: idAreaAtual(),
    verificacao: "todas",
    filtroExtra: (f) => (!tipo.v || f.properties.tipo === tipo.v) && (st.v === "todas" || f.properties.status === st.v),
    aoLegenda: (lista) => {
      const c = { buraco: 0, acessibilidade: 0, resolvida: 0 };
      lista.forEach((f) => { if (f.properties.status === "resolvida") c.resolvida++; else if (f.properties.tipo === "acessibilidade") c.acessibilidade++; else c.buraco++; });
      resumo.replaceChildren(h("h3", {}, "Legenda"), h("div", { class: "legenda-lista" },
        h("div", { class: "l" }, h("i", { style: { background: "#d9453d" } }), "Buraco", h("b", {}, c.buraco)),
        h("div", { class: "l" }, h("i", { style: { background: "#f6c744" } }), "Acessibilidade", h("b", {}, c.acessibilidade)),
        h("div", { class: "l" }, h("i", { style: { background: "#3f9d4f" } }), "Resolvida", h("b", {}, c.resolvida))));
    },
    clusters: false,
    aoClicar: async (f) => {
      const p = f.properties;
      const img = await miniaturaDe(p.id_ocorrencia);
      detalhe.replaceChildren(h("h3", {}, "Detalhes da Ocorrência"),
        img ? h("img", { src: img, alt: "", style: { width: "100%", height: "150px", objectFit: "cover", borderRadius: "14px" } }) : null,
        h("h2", { style: { fontSize: "26px", marginTop: "10px" } }, `#${p.id_ocorrencia}`),
        h("div", { class: "linha", style: { margin: "6px 0" } }, statusBadge({ status: p.status, verificada_em: "x" }), gravBadge(p.gravidade)),
        h("div", { class: "muted" }, `${ROTULO_TIPO_CURTO(p.tipo)} · ${fmtData(p.criado_em)}`),
        h("a", { class: "btn btn-pri btn-bloco", href: "#/gestao/ocorrencia/" + p.id_ocorrencia, style: { marginTop: "12px" }, html: "<span>Ver detalhes</span>" + ic("right", 16) }));
    },
  });
  const chipsClu = h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => mc.alternarClusters(e.target.checked) }), "Mostrar concentração de relatos (heurística, não é risco)");
  const chipsSt = [["aberta", "Abertas"], ["todas", "Todas"]].map(([v, t]) => h("button", { class: "chip " + (st.v === v ? "ativo" : ""), "data-mst": v, onclick: () => { st.v = v; mc.atualizar(); document.querySelectorAll("[data-mst]").forEach((c) => c.classList.toggle("ativo", c.dataset.mst === v)); } }, t));
  const chipsTp = [["", "Todos"], ["buraco", "Buracos"], ["acessibilidade", "Acessibilidade"]].map(([v, t]) => h("button", { class: "chip " + (tipo.v === v ? "ativo" : ""), "data-mtp": v, onclick: () => { tipo.v = v; mc.atualizar(); document.querySelectorAll("[data-mtp]").forEach((c) => c.classList.toggle("ativo", c.dataset.mtp === v)); } }, t));
  return {
    titulo: "Mapa Inteligente",
    sub: "Ocorrências verificadas e em triagem, com concentração por região.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" }, chipsSt, h("span", { style: { width: "10px" } }), chipsTp),
      h("div", { class: "grade g-tudo", style: { alignItems: "start" } },
        h("div", { class: "form", style: { gap: "10px" } }, mc.el, h("div", { class: "linha" }, chipsClu)),
        h("div", { class: "form", style: { gap: "16px" } }, resumo, detalhe))),
  };
}, { titulo: "Mapa Inteligente" });

// ---------------------------------------------------------------- sinalizações
rota("gestao/sinalizacoes", ["gestor", "admin"], async () => {
  const st = { v: "pendente", deslocamento: 0, limite: 50 };
  const corpo = h("div");
  const carregar = async () => {
    corpo.replaceChildren(carregando());
    try {
      const r = await api("GET", "/gestao/sinalizacoes", { query: comArea({ status_analise: st.v, limite: st.limite, deslocamento: st.deslocamento }) });
      const tabela = h("div", { class: "tabela-w" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Ocorrência", "Motivo", "Detalhes", "Enviada em", "Situação", "Ações"].map((t) => h("th", {}, t)))),
        h("tbody", {}, r.itens.length ? r.itens.map((s) => h("tr", {},
          h("td", {}, h("a", { href: "#/gestao/ocorrencia/" + s.id_ocorrencia }, "#" + s.id_ocorrencia), h("div", { class: "ajuda" }, ROTULO_TIPO_CURTO(s.tipo))),
          h("td", {}, ROTULO_MOTIVO[s.motivo] || s.motivo, s.id_ocorrencia_original ? h("div", { class: "ajuda" }, `Original: #${s.id_ocorrencia_original}`) : null),
          h("td", {}, s.descricao || "—"),
          h("td", {}, fmtData(s.criada_em)),
          h("td", {}, badge(s.status_analise === "pendente" ? "Pendente" : s.status_analise === "aceita" ? "Aceita" : "Rejeitada", s.status_analise === "pendente" ? "amarelo" : s.status_analise === "aceita" ? "verde" : "cinza")),
          h("td", {}, s.status_analise === "pendente" ? h("div", { class: "linha" },
            h("button", { class: "btn btn-pri btn-peq", onclick: () => analisarSinalizacao(s.id_sinalizacao, "aceita", carregar) }, "Aceitar"),
            h("button", { class: "btn btn-sec btn-peq", onclick: () => analisarSinalizacao(s.id_sinalizacao, "rejeitada", carregar) }, "Rejeitar")) : "—")))
        : h("tr", {}, h("td", { colspan: 6 }, vazio("Nenhuma sinalização nesta lista.", "alert"))))));
      corpo.replaceChildren(tabela, paginacao({
        total: r.total,
        limite: st.limite,
        deslocamento: st.deslocamento,
        aoMudar: (d) => { st.deslocamento = d; carregar(); },
      }));
    } catch (e) { corpo.replaceChildren(erroTela(e)); }
  };
  await carregar();
  return {
    titulo: "Sinalizações",
    sub: "Avisos dos cidadãos sobre duplicidades, localização ou informações erradas.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "filtros" }, [["pendente", "Pendentes"], ["aceita", "Aceitas"], ["rejeitada", "Rejeitadas"], ["todas", "Todas"]].map(([v, t]) => h("button", { class: "chip " + (st.v === v ? "ativo" : ""), "data-sg": v, onclick: () => { st.v = v; st.deslocamento = 0; document.querySelectorAll("[data-sg]").forEach((c) => c.classList.toggle("ativo", c.dataset.sg === v)); carregar(); } }, t))),
      corpo),
  };
}, { titulo: "Sinalizações" });

// ---------------------------------------------------------------- estatísticas
rota("gestao/estatisticas", ["gestor", "admin"], async () => {
  const [res, periodoInicial] = await Promise.all([
    api("GET", "/gestao/resumo", { query: comArea() }),
    api("GET", "/gestao/estatisticas", { query: comArea({ dias: 30 }) }),
  ]);
  const ps = res.por_status;
  const total = Object.values(ps).reduce((a, b) => a + b, 0);
  const resolvidas = ps.resolvida || 0, abertas = ps.aberta || 0, descartadas = ps.descartada || 0, duplicadas = ps.duplicada || 0;
  const porTipo = {}, porGrav = { leve: 0, moderado: 0, grave: 0, sem: 0 };
  res.abertas_por_tipo_e_gravidade.forEach((x) => {
    porTipo[x.tipo] = (porTipo[x.tipo] || 0) + x.n;
    porGrav[x.gravidade || "sem"] = (porGrav[x.gravidade || "sem"] || 0) + x.n;
  });
  const somaT = Object.values(porTipo).reduce((a, b) => a + b, 0) || 1;
  const maxG = Math.max(1, ...Object.values(porGrav));
  const kpi = (cls, icone, valor, rot) => h("div", { class: "kpi " + cls }, h("span", { html: ic(icone, 24) }), h("div", { class: "valor" }, typeof valor === "number" ? fmtNum(valor) : valor), h("div", { class: "rotulo" }, rot));
  const periodoConteudo = h("div");
  const renderPeriodo = (dados) => {
    const dias = dados.por_dia || [];
    const maxDia = Math.max(1, ...dias.flatMap((d) => [d.registradas, d.resolvidas]));
    const passoRotulo = Math.max(1, Math.ceil(dias.length / 10));
    const barras = h("div", { style: { overflowX: "auto" } },
      h("div", { class: "grafico-barras", style: { height: "210px", gap: "3px", minWidth: dias.length > 30 ? `${dias.length * 9}px` : "100%" } },
        dias.map((d, i) => {
          const data = new Date(`${d.dia}T12:00:00`);
          const rotulo = data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
          return h("div", {
            class: "col",
            style: { minWidth: dias.length > 30 ? "6px" : "0", gap: "4px" },
            title: `${rotulo}: ${d.registradas} registradas, ${d.resolvidas} resolvidas`,
            "aria-label": `${rotulo}: ${d.registradas} registradas, ${d.resolvidas} resolvidas`,
          },
          h("div", { class: "pilha", style: { height: "155px", flexDirection: "row", alignItems: "flex-end", gap: "2px" } },
            h("i", { style: { flex: 1, height: `${(d.registradas / maxDia) * 100}%`, background: "#f6c744" } }),
            h("i", { style: { flex: 1, height: `${(d.resolvidas / maxDia) * 100}%`, background: "#3f9d4f" } })),
          i % passoRotulo === 0 || i === dias.length - 1 ? h("small", {}, rotulo) : h("small", {}, ""));
        })));
    const media = dados.tempo_medio_solucao_horas;
    periodoConteudo.replaceChildren(
      h("div", { class: "grade g4" },
        kpi("escuro", "alert", dados.registradas, "Registradas no período"),
        kpi("claro", "check", dados.resolvidas, "Resolvidas no período"),
        kpi("amarelo", "clock", media === null ? "—" : `${Number(media).toLocaleString("pt-BR")} h`, "Tempo médio até resolver"),
        kpi("cinza", "layers", dados.abertas_agora, "Abertas atualmente")),
      h("div", { class: "cartao", style: { marginTop: "14px" } },
        h("h3", { html: ic("chart", 20) + "<span>Movimentação diária</span>" }),
        h("div", { class: "legenda-lista" },
          h("div", { class: "l" }, h("i", { style: { background: "#f6c744" } }), "Registradas"),
          h("div", { class: "l" }, h("i", { style: { background: "#3f9d4f" } }), "Resolvidas")),
        barras));
  };
  const selPeriodo = h("select", { class: "entrada", "aria-label": "Período das estatísticas", onchange: async (e) => {
    periodoConteudo.replaceChildren(carregando());
    try {
      const dados = await api("GET", "/gestao/estatisticas", { query: comArea({ dias: Number(e.target.value) }) });
      renderPeriodo(dados);
    } catch (erro) {
      periodoConteudo.replaceChildren(erroTela(erro));
    }
  } },
  h("option", { value: 7 }, "Últimos 7 dias"),
  h("option", { value: 30, selected: true }, "Últimos 30 dias"),
  h("option", { value: 90 }, "Últimos 90 dias"));
  renderPeriodo(periodoInicial);
  return {
    titulo: "Estatísticas e Relatórios",
    sub: "Acompanhe os dados das ocorrências e a eficiência do atendimento.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "cartao" },
        h("div", { class: "linha", style: { justifyContent: "space-between", marginBottom: "12px" } },
          h("h3", { html: ic("chart", 20) + "<span>Estatísticas por período</span>" }),
          selPeriodo),
        periodoConteudo),
      h("div", { class: "grade g4" },
        kpi("escuro", "alert", total, "Total de ocorrências"),
        kpi("claro", "check", resolvidas, `Resolvidas (${fmtPct(total ? (resolvidas / total) * 100 : 0)})`),
        kpi("amarelo", "clock", abertas, "Em aberto"),
        kpi("cinza", "trash", descartadas + duplicadas, "Descartadas e duplicadas")),
      h("div", { class: "grade g2" },
        h("div", { class: "cartao" }, h("h3", { html: ic("layers", 20) + "<span>Abertas por tipo de problema</span>" }),
          h("div", { class: "barra", style: { marginBottom: "14px" } }, Object.entries(porTipo).map(([t, n], i) => h("i", { style: { width: `${(n / somaT) * 100}%`, background: i ? "#1d1d1b" : "#f6c744" } }))),
          h("div", { class: "legenda-lista" }, Object.entries(porTipo).map(([t, n], i) => h("div", { class: "l" }, h("i", { style: { background: i ? "#1d1d1b" : "#f6c744" } }), ROTULO_TIPO_CURTO(t), h("b", {}, `${fmtNum(n)} · ${fmtPct((n / somaT) * 100)}`))))),
        h("div", { class: "cartao" }, h("h3", { html: ic("chart", 20) + "<span>Abertas por gravidade</span>" }),
          h("div", { class: "grafico-barras" }, [["leve", "Baixa", "#3f9d4f"], ["moderado", "Média", "#f6c744"], ["grave", "Alta", "#d9453d"], ["sem", "Sem classif.", "#bdb7a6"]].map(([k, t, cor]) =>
            h("div", { class: "col" }, h("div", { style: { width: "100%", maxWidth: "56px", height: `${(porGrav[k] / maxG) * 180}px`, background: cor, borderRadius: "8px 8px 0 0", minHeight: "2px" } }), h("b", {}, fmtNum(porGrav[k])), h("small", {}, t)))))),
      h("div", { class: "grade g3" },
        h("div", { class: "cartao", style: { textAlign: "center" } }, anel(total ? (resolvidas / total) * 100 : 0, "#3f9d4f"), h("p", { class: "ajuda", style: { marginTop: "8px" } }, "Taxa de resolvidas")),
        h("div", { class: "cartao", style: { textAlign: "center" } }, anel(res.triagem_pendente ? 100 : 0, "#f6c744"), h("p", { class: "ajuda", style: { marginTop: "8px" } }, `Triagem pendente: ${fmtNum(res.triagem_pendente)}`)),
        h("div", { class: "cartao", style: { textAlign: "center" } }, anel(res.sinalizacoes_pendentes ? 100 : 0, "#d9453d"), h("p", { class: "ajuda", style: { marginTop: "8px" } }, `Sinalizações pendentes: ${fmtNum(res.sinalizacoes_pendentes)}`))),
    ),
  };
}, { titulo: "Estatísticas e Relatórios" });

// ---------------------------------------------------------------- alertas por e-mail
rota("gestao/alertas", ["gestor", "admin"], async () => {
  const contatos = await api("GET", "/gestao/alertas/contatos", { query: comArea() });
  const historico = await api("GET", "/gestao/alertas", { query: comArea({ limite: 10 }) });
  const lista = h("div", { class: "lista" }, contatos.length ? contatos.map((c) => h("div", { class: "item", style: { cursor: "default" } },
    h("div", { class: "ico-redondo ico-amarelo", html: ic("bell", 20) }),
    h("div", { class: "corpo" }, h("div", { class: "titulo" }, c.rotulo || "Contato"), h("div", { class: "sub" }, c.destino)),
    h("button", { class: "btn btn-perigo btn-peq", onclick: async () => { if (await confirmar("Remover este e-mail dos alertas?", { ok: "Remover", perigo: true })) { await api("DELETE", `/gestao/alertas/contatos/${c.id_contato}`); toast("Contato removido."); renderRota(); } }, html: ic("trash", 15) }))) : [vazio("Nenhum e-mail cadastrado. Cidades sem contato não geram alertas.", "bell")]);

  const dest = h("input", { class: "entrada", type: "email", placeholder: "obras@cidade.gov.br", required: true });
  const rot = h("input", { class: "entrada", placeholder: "Ex.: Secretaria de Obras", maxlength: 80 });
  const erro = h("p", { class: "erro-campo" });
  const formNovo = h("form", { class: "form", onsubmit: async (e) => {
    e.preventDefault();
    try {
      const corpo = { canal: "email", destino: dest.value.trim().toLowerCase(), rotulo: rot.value.trim() || null };
      if (sessao.papel === "admin" && estado.idArea) corpo.id_area = estado.idArea;
      await api("POST", "/gestao/alertas/contatos", { corpo });
      toast("E-mail cadastrado.");
      renderRota();
    } catch (err) { erro.textContent = err.message; }
  } }, campo("E-mail da secretaria", dest), campo("Nome do setor", rot), erro, h("button", { class: "btn btn-pri", type: "submit", html: ic("plus", 16) + "<span>Cadastrar e-mail</span>" }));

  const simular = async (simulado) => {
    try {
      const r = await api("POST", "/gestao/alertas/verificar", { query: comArea({ simular: simulado }) });
      toast(r.alertas.length ? `${r.alertas.length} alerta(s) ${simulado ? "simulado(s)" : "gerado(s)"}.` : "Nenhum cluster novo agora.");
      if (!simulado) renderRota();
      else {
        modal({ titulo: "Simulação de alertas", corpo: h("div", { class: "form" }, r.alertas.length ? r.alertas.map((a) => h("div", { class: "item", style: { cursor: "default" } }, h("div", { class: "corpo" }, h("div", { class: "titulo" }, `${a.total_ocorrencias} ocorrência(s) · nível ${a.nivel}`), h("div", { class: "sub" }, `Motivo: ${a.motivo} · Destinatários: ${a.destinatarios_total}`)))) : vazio("Nada seria avisado agora.", "info")), acoes: [{ texto: "Fechar", classe: "btn-sec" }] });
      }
    } catch (e) { toast(e.message, "erro"); }
  };

  return {
    titulo: "Alertas por E-mail",
    sub: "Avise a secretaria quando surgir uma concentração de ocorrências novas numa região.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } },
      h("div", { class: "grade g2", style: { alignItems: "start" } },
        h("div", { class: "cartao" }, h("h3", { html: ic("bell", 20) + "<span>Destinatários</span>" }), lista, h("div", { style: { marginTop: "16px" } }, formNovo)),
        h("div", { class: "form", style: { gap: "16px" } },
          h("div", { class: "cartao" }, h("h3", { html: ic("refresh", 20) + "<span>Conferir agora</span>" }),
            h("p", { class: "muted", style: { marginBottom: "12px" } }, "O sistema confere os clusters automaticamente. Use a simulação para ver o que seria avisado, sem enviar nada."),
            h("div", { class: "linha" },
              h("button", { class: "btn btn-sec", onclick: () => simular(true), html: ic("eye", 16) + "<span>Simular</span>" }),
              h("button", { class: "btn btn-pri", onclick: () => simular(false), html: ic("send", 16) + "<span>Conferir e enviar</span>" }))),
          h("div", { class: "cartao" }, h("h3", { html: ic("clock", 20) + "<span>Últimos alertas</span>" }),
            historico.itens.length ? h("div", { class: "lista" }, historico.itens.map((a) => h("div", { class: "item", style: { cursor: "default" } },
              h("div", { class: "corpo" }, h("div", { class: "titulo" }, `${a.total_ocorrencias} ocorrências · ${a.nivel}`), h("div", { class: "sub" }, `${fmtData(a.criado_em)} · ${a.motivo}`)),
              badge(a.status, a.status === "enviado" ? "verde" : a.status === "falhou" ? "vermelho" : "amarelo")))) : h("p", { class: "muted" }, "Nenhum alerta gerado ainda.")))),
    ),
  };
}, { titulo: "Alertas por E-mail" });

// ---------------------------------------------------------------- visual da gestão
// Carrega o gestao.css e marca as telas da gestão, sem alterar o index.html nem o app.js.
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "css/gestao.css";
  document.head.append(css);

  const raiz = document.getElementById("app");
  new MutationObserver(() => {
    const shell = raiz.querySelector(":scope > .shell");
    if (!shell) return; // telas de acesso não têm .shell
    const [area, pagina] = location.hash.replace(/^#\/?/, "").split("?")[0].split("/");
    if (area !== "gestao" && sessao.papel !== "gestor") return;
    shell.classList.add("g-app", "g-" + (area === "gestao" ? pagina || "dash" : area));
    if (area === "gestao" && (!pagina || pagina === "ocorrencias")) shell.classList.add("g-foto");
  }).observe(raiz, { childList: true });
})();
// ---------------------------------------------------------------- recursos de contas suspensas
rota("gestao/recursos", ["gestor", "admin"], async () => {
  const r = await api("GET", "/gestao/recursos", { query: comArea({ limite: 50 }) });
  const cartao = (x) => {
    const resposta = h("textarea", { class: "entrada", maxlength: 1000, placeholder: "Resposta (mínimo de 10 letras)" });
    const responder = async (aceitar) => {
      try { const res = await api("POST", `/gestao/recursos/${x.id_recurso}/responder`, { corpo: { aceitar, resposta: resposta.value.trim() } }); toast(res.mensagem); renderRota(); }
      catch (e) { toast(e.message, "erro"); }
    };
    return h("div", { class: "cartao form" }, h("b", {}, `${x.nome} (${x.email})`), h("span", { class: "muted" }, fmtData(x.criado_em)), h("p", {}, x.texto),
      sessao.papel === "gestor" ? resposta : null,
      sessao.papel === "gestor" ? h("div", { class: "linha" },
        h("button", { class: "btn btn-pri", onclick: () => responder(true) }, "Aceitar e reativar"),
        h("button", { class: "btn btn-perigo", onclick: () => responder(false) }, "Negar")) : null);
  };
  return {
    titulo: "Recursos",
    sub: "Pedidos de revisão de contas suspensas.",
    corpo: h("div", { class: "conteudo", style: { padding: 0 } }, r.itens.length ? r.itens.map(cartao) : vazio("Nenhum recurso pendente.", "alert")),
  };
}, { titulo: "Recursos" });
