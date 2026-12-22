# PavimentAI: sistema completo (API + site)

Estrutura:

```
pavimentai/
├── api/   backend FastAPI (o mesmo da entrega, sem o .env)
└── web/   site: cidadão (celular e computador), gestão municipal e administração
```

A API serve o site na pasta `web/` em `/web/` (mesmo endereço, sem CORS).

## Como rodar

1. Dentro de `api/`, copie `.env.example` para `.env` e preencha `DB_PASSWORD`, `DB_ADMIN_PASSWORD` e um `JWT_SECRET` novo (mínimo de 32 caracteres).
2. Instale as dependências e crie o banco (PostgreSQL com PostGIS já rodando):
   ```
   pip install -r requirements.txt
   PGPASSWORD=<senha do postgres> python scripts/inicializar_banco.py
   ```
3. Suba o servidor a partir de `api/`:
   ```
   uvicorn app.main:app --reload
   ```
4. Abra `http://127.0.0.1:8000/web/`.

Para promover alguém a gestor ou admin, use `scripts/definir_papel.py`, ou entre como admin e use o painel "Administradores Municipais".

## Celular: câmera e galeria

- A câmera e a localização do celular só funcionam em **HTTPS** (ou em `localhost`). Para testar no celular, publique o site em HTTPS ou use um túnel com HTTPS.
- Foto da câmera: o app envia a localização do aparelho no momento da foto. A API exige que o aparelho esteja a até 100 m do local e que a foto seja tirada até 10 min antes do envio.
- Foto da galeria: a API exige data e GPS gravados no arquivo (EXIF), com no máximo 7 dias. Se a foto não tiver isso, o site mostra a mensagem da API.

## Configuração

- `web/js/config.js`: endereço da API. Vazio = mesmo endereço (padrão). Se o site ficar em outro domínio, preencha o endereço e inclua o domínio do site em `CORS_ORIGENS` no `.env`.
- `web/img/banner.jpg`: foto do topo das telas (opcional). Se não existir, aparece um fundo preto com o padrão das referências.

## Limites conhecidos

- **Fontes**: usei *DM Serif Display* (títulos) e *Inter* (texto), como aproximação das telas de referência. Confirme se são as mesmas da sua marca.
- **Endereço por extenso**: a API devolve só latitude e longitude. As telas mostram as coordenadas; não há geocodificação reversa.
- **Estatísticas com série mensal e exportação em PDF**: a API não tem esses endpoints. As estatísticas usam o resumo atual (`/gestao/resumo`).
- **Notificações do cidadão**: a API não tem um endpoint de notificações. A tela é montada a partir das suas ocorrências e do status delas.
- **Equipe do gestor**: a API só lista usuários para o admin. O gestor não tem a tela "Equipe".
- **Justificativa visível ao cidadão**: a API não expõe a justificativa da gestão para o cidadão.
- **Clusters**: o endpoint de concentração (`/ocorrencias/clusters`) aceita áreas de até 2 graus (`MAX_GRAUS_CLUSTERS` em `ocorrencias.py`). Com zoom menor, o mapa mostra só os pinos. O mapa comum aceita até 10 graus.
