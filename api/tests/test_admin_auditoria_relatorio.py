from app.seguranca import gerar_hash_senha


def _conta(c, email, papel, telefone):
    return c.execute(
        "INSERT INTO usuarios (nome, email, telefone, hash_senha, papel, status_conta, email_verificado) "
        "VALUES (%s, %s, %s, %s, %s, 'ativa', true) RETURNING id_usuario",
        (papel, email, telefone, gerar_hash_senha("Senha@forte123"), papel),
    ).fetchone()[0]


def test_itens_47_50_52(client_api, admin_conn):
    admin_conn.execute("DELETE FROM auditoria")
    emails = ("t_admin@x.com", "t_cid@x.com")
    admin_conn.execute("DELETE FROM sessoes WHERE id_usuario IN (SELECT id_usuario FROM usuarios WHERE email = ANY(%s))", (list(emails),))
    admin_conn.execute("DELETE FROM usuarios WHERE email = ANY(%s)", (list(emails),))
    _conta(admin_conn, emails[0], "admin", "11900000901")
    cid = _conta(admin_conn, emails[1], "cidadao", "11900000902")

    def entrar(email):
        return client_api.post("/auth/login", data={"username": email, "password": "Senha@forte123"})

    h = {"Authorization": "Bearer " + entrar(emails[0]).json()["access_token"]}
    hc = {"Authorization": "Bearer " + entrar(emails[1]).json()["access_token"]}
    motivo = {"motivo": "fotos falsas repetidas"}

    assert client_api.get("/admin/auditoria", headers=hc).status_code == 403
    assert client_api.post(f"/admin/usuarios/{cid}/suspender", json=motivo, headers=hc).status_code == 403
    assert client_api.post(f"/admin/usuarios/{cid}/suspender", json=motivo, headers=h).status_code == 200
    assert client_api.get("/admin/auditoria", headers=hc).status_code == 401
    assert client_api.post(f"/admin/usuarios/{cid}/suspender", json=motivo, headers=h).status_code == 409
    assert client_api.post(f"/admin/usuarios/{cid}/reativar", json=motivo, headers=h).status_code == 200
    assert client_api.delete(f"/admin/usuarios/{cid}", headers=h).status_code == 200

    r = client_api.get("/gestao/relatorio.csv", params={"status": "todas"}, headers=h)
    assert r.status_code == 200 and "Código" in r.text

    acoes = [x["acao"] for x in client_api.get("/admin/auditoria", headers=h).json()["itens"]]
    for a in ("conta_suspensa", "conta_reativada", "conta_cidadao_desativada_pelo_admin", "relatorio_exportado"):
        assert a in acoes
