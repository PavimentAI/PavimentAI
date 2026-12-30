"""Item 21: os filtros de Minhas Ocorrências passam a valer para todas as páginas. Rode na pasta principal."""
from pathlib import Path

API = Path("api/app/routers/ocorrencias.py")
TELA = Path("web/js/cidadao.js")

trocas = {
    API: [
        ('''    status: Literal["aberta", "resolvida", "descartada", "duplicada", "todas"] = "todas",
    limite: Annotated[int, Query(ge=1, le=100)] = 50,''',
         '''    status: Literal["aberta", "resolvida", "descartada", "duplicada", "todas"] = "todas",
    situacao: Literal["todas", "analise", "atendimento", "resolvidas", "descartadas"] = "todas",
    limite: Annotated[int, Query(ge=1, le=100)] = 50,'''),
        ('''          AND (%(status)s = 'todas' OR status = %(status)s)
        ORDER BY criado_em DESC''',
         '''          AND (%(status)s = 'todas' OR status = %(status)s)
          AND CASE %(situacao)s
                WHEN 'analise'     THEN status = 'aberta' AND verificada_em IS NULL
                WHEN 'atendimento' THEN status = 'aberta' AND verificada_em IS NOT NULL
                WHEN 'resolvidas'  THEN status = 'resolvida'
                WHEN 'descartadas' THEN status IN ('descartada', 'duplicada')
                ELSE true
              END
        ORDER BY criado_em DESC'''),
        ('{"usuario": u["id_usuario"], "status": status},',
         '{"usuario": u["id_usuario"], "status": status, "situacao": situacao},'),
    ],
    TELA: [
        ('query: { status: filtro.v === "descartadas" ? "descartada" : "todas", limite: pag.limite,',
         'query: { situacao: filtro.v, limite: pag.limite,'),
        ('''    const itens = r.itens.filter((o) => {
      const s = situacaoCidadao(o)[0];
      if (filtro.v === "todas") return true;
      if (filtro.v === "analise") return s === "Em análise";
      if (filtro.v === "atendimento") return s === "Em atendimento";
      if (filtro.v === "resolvidas") return s === "Resolvida";
      if (filtro.v === "descartadas") return s === "Descartada";
      return true;
    });
''', '''    const itens = r.itens;
'''),
    ],
}

prontos = []
for arquivo, lista in trocas.items():
    original = arquivo.read_bytes()
    crlf = b"\r\n" in original
    texto = original.decode("utf-8").replace("\r\n", "\n")
    for antigo, novo in lista:
        if texto.count(antigo) != 1:
            print(f"Nada foi alterado. Não encontrei este trecho em {arquivo}:\n{antigo}")
            raise SystemExit(1)
        texto = texto.replace(antigo, novo)
    if crlf:
        texto = texto.replace("\n", "\r\n")
    prontos.append((arquivo, texto.encode("utf-8")))

for arquivo, conteudo in prontos:
    arquivo.write_bytes(conteudo)
print("Pronto! Os filtros agora valem para todas as páginas.")
