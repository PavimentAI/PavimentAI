"""Suspensão de contas de cidadão pela gestão e recurso de quem foi suspenso."""
from contextlib import contextmanager
from typing import Annotated, Literal

import psycopg.errors
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from pydantic import BaseModel, Field, StringConstraints

from .. import auditoria
from ..config import settings
from ..db import get_conn
from ..limite import RegraLimite, verificar_limite
from ..paginacao import paginar
from ..seguranca import verificar_senha
from .gestao import Gestao, _escopo

router = APIRouter(tags=["Suspensão e recursos"])
Id = Annotated[int, Path(ge=1, le=2**63 - 1)]
Texto = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class SuspenderIn(BaseModel):
    motivo: Texto = Field(min_length=10)


class RecursoIn(BaseModel):
    email: str
    senha: str
    texto: Texto = Field(min_length=20)


class RespostaIn(BaseModel):
    aceitar: bool
    resposta: Texto = Field(min_length=10)


@contextmanager
def _regras_do_banco():
    """As funções do banco conferem papel e município; aqui o erro vira resposta HTTP."""
    try:
        yield
    except psycopg.errors.InsufficientPrivilege as e:
        raise HTTPException(403, e.diag.message_primary)
    except psycopg.errors.NoData as e:
        raise HTTPException(404, e.diag.message_primary)
    except psycopg.errors.InvalidParameterValue as e:
        raise HTTPException(422, e.diag.message_primary)


@router.post("/gestao/usuarios/{id_usuario}/suspender")
def suspender(id_usuario: Id, dados: SuspenderIn, u=Depends(Gestao), conn=Depends(get_conn)):
    with _regras_do_banco():
        conn.execute(
            "SELECT gestao_suspender_conta(%s, %s, %s)", (u["id_usuario"], id_usuario, dados.motivo)
        )
    return {"mensagem": "Conta suspensa."}


@router.post("/contas/recurso", status_code=201)
def abrir_recurso(request: Request, dados: RecursoIn, conn=Depends(get_conn)):
    """Sem token, porque conta suspensa não faz login: confirma e-mail e senha."""
    verificar_limite(
        request, conn, "login",
        RegraLimite(settings.limite_ip_login, settings.janela_ip_login_min * 60,
                    "Muitas tentativas. Tente novamente mais tarde."),
    )
    u = conn.execute(
        "SELECT id_usuario, hash_senha FROM usuarios WHERE lower(email) = %s",
        (dados.email.strip().lower(),),
    ).fetchone()
    if u:
        falhas = conn.execute(
            """
            SELECT count(*) AS n FROM auditoria
            WHERE id_usuario = %s AND acao = 'login_falha'
              AND criado_em > now() - make_interval(mins => %s)
            """,
            (u["id_usuario"], settings.bloqueio_login_min),
        ).fetchone()["n"]
        if falhas >= settings.max_falhas_login:
            raise HTTPException(429, "Muitas tentativas erradas. Tente novamente mais tarde.")
    if not verificar_senha(dados.senha, u["hash_senha"] if u else None):
        if u:
            auditoria.registrar(conn, "login_falha", u["id_usuario"], "usuarios", u["id_usuario"])
            conn.commit()
        raise HTTPException(401, "E-mail ou senha incorretos")
    try:
        with _regras_do_banco():
            conn.execute("SELECT abrir_recurso_suspensao(%s, %s)", (u["id_usuario"], dados.texto))
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "Você já tem um recurso aguardando resposta.")
    return {"mensagem": "Recurso enviado. A gestão da cidade vai analisar."}


@router.get("/gestao/recursos")
def listar_recursos(
    situacao: Literal["pendente", "aceito", "negado", "todos"] = "pendente",
    id_area: Annotated[int | None, Query(ge=1)] = None,
    limite: Annotated[int, Query(ge=1, le=100)] = 20,
    deslocamento: Annotated[int, Query(ge=0)] = 0,
    u=Depends(Gestao),
    conn=Depends(get_conn),
):
    return paginar(
        conn,
        """
        SELECT r.id_recurso, r.id_usuario, c.nome, c.email, r.texto, r.status, r.resposta,
               r.criado_em, r.respondido_em, count(*) OVER () AS total
        FROM recursos_suspensao r JOIN usuarios c ON c.id_usuario = r.id_usuario
        WHERE (%(st)s::text IS NULL OR r.status = %(st)s::text)
          AND (%(a)s::int IS NULL
               OR EXISTS (SELECT 1 FROM ocorrencias o
                           WHERE o.id_usuario_criador = r.id_usuario AND o.id_area = %(a)s::int)
               OR EXISTS (SELECT 1 FROM denuncias_usuario d
                           WHERE d.id_usuario_denunciado = r.id_usuario AND d.id_area = %(a)s::int))
        ORDER BY r.criado_em
        LIMIT %(limite)s OFFSET %(desloc)s
        """,
        {"a": _escopo(u, id_area), "st": None if situacao == "todos" else situacao,
         "limite": limite, "desloc": deslocamento},
        limite,
        deslocamento,
    )


@router.post("/gestao/recursos/{id_recurso}/responder")
def responder(id_recurso: Id, dados: RespostaIn, u=Depends(Gestao), conn=Depends(get_conn)):
    with _regras_do_banco():
        conn.execute(
            "SELECT gestao_responder_recurso(%s, %s, %s, %s)",
            (u["id_usuario"], id_recurso, dados.aceitar, dados.resposta),
        )
    return {"mensagem": "Conta reativada." if dados.aceitar else "Recurso negado."}
