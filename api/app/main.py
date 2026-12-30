import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .db import get_conn, pool, pool_admin
from .erros import registrar_handlers
from .notificacoes import laco_de_verificacao
from .routers import admin, alertas, areas, auth, avisos, cep, fotos, gestao, ocorrencias, sinalizacoes, suspensao
from .servico_yolo import AREA_GRAVE, AREA_MODERADO, carregar_modelo

log = logging.getLogger("pavimentai")


@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open(wait=True, timeout=10)  # falha logo se não conseguir conectar no banco
    if pool_admin is not None:
        pool_admin.open(wait=False)  # se a senha estiver errada, só as rotas /admin reclamam
    # Garante que a pasta de uploads exista
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    # Tenta pré-carregar o modelo YOLO no startup para evitar latência no primeiro upload
    try:
        carregar_modelo()
    except Exception as exc:
        log.warning("Modelo YOLO não pôde ser pré-carregado no startup: %s", exc)
    # Conferência automática de clusters (avisa a secretaria por e-mail). Intervalo 0 = desligada.
    tarefa_alertas = None
    if settings.alerta_cluster_intervalo_min > 0:
        tarefa_alertas = asyncio.create_task(laco_de_verificacao())
    yield
    if tarefa_alertas is not None:
        tarefa_alertas.cancel()
        with suppress(asyncio.CancelledError):
            await tarefa_alertas
    pool.close()
    if pool_admin is not None:
        pool_admin.close()


app = FastAPI(title="PavimentAI API", version="1.0.0", lifespan=lifespan)

registrar_handlers(app)  # todo erro sai como {codigo, mensagem}

# Deixa o front (HTML/JS em outro endereço) chamar a API pelo navegador
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origens.split(",") if o.strip()],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

app.include_router(auth.router)
app.include_router(areas.router)
app.include_router(cep.router)
app.include_router(ocorrencias.router)
app.include_router(fotos.router)
app.include_router(alertas.router)  # antes de gestao: /gestao/alertas não pode cair numa rota de /gestao
app.include_router(gestao.router)
app.include_router(suspensao.router)


@app.get("/criterios-gravidade", tags=["Ocorrências"])
def criterios_de_gravidade():
    """Como a IA estima a gravidade: área da caixa em relação à foto. Ainda é um rascunho."""
    moderado, grave = round(AREA_MODERADO * 100), round(AREA_GRAVE * 100)
    return {"status": "rascunho", "niveis": [
        {"codigo": "leve", "nome": "Baixa", "descricao": f"Buraco ocupa menos de {moderado}% da foto."},
        {"codigo": "moderado", "nome": "Média", "descricao": f"De {moderado}% até menos de {grave}% da foto."},
        {"codigo": "grave", "nome": "Alta", "descricao": f"{grave}% da foto ou mais."},
    ]}
app.include_router(admin.router)
app.include_router(sinalizacoes.router)
app.include_router(avisos.router)


@app.get("/saude")
def saude(conn=Depends(get_conn)):
    """Teste rápido de ponta a ponta: API -> banco -> PostGIS -> índice de ocorrências abertas."""
    row = conn.execute(
        """
        SELECT current_user      AS usuario_banco,
               postgis_version() AS postgis,
               (SELECT count(*) FROM ocorrencias WHERE status = 'aberta') AS ocorrencias_abertas
        """
    ).fetchone()
    return {"status": "ok", **row}


# A página atual fica na raiz do projeto; /web continua servindo os painéis.
if settings.web_dir.is_dir():
    diretorio_projeto = settings.web_dir.parent

    @app.get("/", include_in_schema=False)
    @app.get("/index.html", include_in_schema=False)
    def pagina_inicial():
        return FileResponse(settings.web_dir / "index.html")

    @app.get("/mapa.html", include_in_schema=False)
    def pagina_mapa():
        return FileResponse(settings.web_dir / "mapa.html")

    @app.get("/web", include_in_schema=False)
    @app.get("/web/", include_in_schema=False)
    def abrir_front_atual():
        return RedirectResponse("/", status_code=307)

    app.mount(
        "/assets",
        StaticFiles(directory=diretorio_projeto / "assets"),
        name="assets",
    )
    app.mount("/web", StaticFiles(directory=settings.web_dir, html=True), name="web")
    
    for pasta in ("css", "js", "img"):
        app.mount(f"/{pasta}", StaticFiles(directory=settings.web_dir / pasta), name=pasta)