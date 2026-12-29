"""Regra: ocorrência só é registrada com foto. A IA é simulada (não precisa do modelo)."""
import json
from io import BytesIO

import pytest
from PIL import Image

from app.config import settings
from app.routers import fotos
from app.seguranca import gerar_hash_senha

SENHA = "Senha#12345"
LAT, LON = -23.650, -46.460


@pytest.fixture
def mundo(admin_conn, client_api, monkeypatch, tmp_path):
    def limpar():
        admin_conn.execute("TRUNCATE limites_requisicoes_ip")
        admin_conn.execute(
            "TRUNCATE ocorrencia_midias, midias, deteccoes_ia, historico_status, sinalizacoes, "
            "ocorrencias, usuarios, areas_atendimento RESTART IDENTITY CASCADE"
        )

    limpar()
    monkeypatch.setattr(settings, "exigir_foto", True)
    monkeypatch.setattr(settings, "uploads_dir", tmp_path)
    admin_conn.execute(
        "INSERT INTO areas_atendimento (nome, codigo_ibge, geometria) VALUES ('Cidade', '9999993', "
        "'SRID=4326;MULTIPOLYGON(((-46.51 -23.72,-46.41 -23.72,-46.41 -23.62,-46.51 -23.62,-46.51 -23.72)))')"
    )
    admin_conn.execute(
        """INSERT INTO usuarios (nome, email, telefone, hash_senha, papel, status_conta, email_verificado)
           VALUES ('bia', 'bia@teste.com', '11911112222', %s, 'cidadao', 'ativa', true)""",
        (gerar_hash_senha(SENHA),),
    )
    r = client_api.post("/auth/login", data={"username": "bia@teste.com", "password": SENHA})
    assert r.status_code == 200, r.text
    yield client_api, {"Authorization": f"Bearer {r.json()['access_token']}"}
    limpar()


def _ia(monkeypatch, veredito, confianca):
    monkeypatch.setattr(fotos, "analisar_imagem", lambda _: {
        "veredito": veredito, "melhor_confianca": confianca, "pior_gravidade": None, "caixas": []})


def _enviar(client, headers):
    foto = BytesIO()
    Image.new("RGB", (640, 480), (90, 90, 90)).save(foto, "JPEG")
    dados = {"tipo": "buraco", "latitude": LAT, "longitude": LON}
    return client.post(
        "/ocorrencias/com-foto",
        data={"dados": json.dumps(dados), "latitude": LAT, "longitude": LON},
        files={"arquivo": ("foto.jpg", foto.getvalue(), "image/jpeg")},
        headers=headers,
    )


def _total(admin_conn):
    return admin_conn.execute("SELECT count(*) FROM ocorrencias").fetchone()[0]


def test_rota_antiga_recusa_registro_sem_foto(mundo, admin_conn):
    client, headers = mundo
    r = client.post("/ocorrencias", json={"tipo": "buraco", "latitude": LAT, "longitude": LON}, headers=headers)
    assert r.status_code == 422
    assert _total(admin_conn) == 0


def test_rota_nova_sem_arquivo_da_422(mundo, admin_conn):
    client, headers = mundo
    r = client.post("/ocorrencias/com-foto", data={"dados": "{}"}, headers=headers)
    assert r.status_code == 422
    assert _total(admin_conn) == 0


def test_foto_sem_buraco_nao_registra_nada(mundo, admin_conn, monkeypatch):
    client, headers = mundo
    _ia(monkeypatch, "recusada", 0.0)
    assert _enviar(client, headers).status_code == 422
    assert _total(admin_conn) == 0


def test_buraco_confirmado_registra_e_devolve_mensagem(mundo, admin_conn, monkeypatch):
    client, headers = mundo
    _ia(monkeypatch, "confirmada", 0.9)
    r = _enviar(client, headers)
    assert r.status_code == 201, r.text
    assert "90%" in r.json()["mensagem_ia"]
    assert r.json()["situacao_ia"] == "confirmada"
    assert _total(admin_conn) == 1
