import json

from fastapi import APIRouter, Depends

from ..db import get_conn

router = APIRouter(tags=["Áreas de atendimento"])


@router.get("/publico/resumo")
def resumo_publico(conn=Depends(get_conn)):
    """Agregados seguros para a página inicial, sem dados pessoais ou geolocalização."""
    totais = conn.execute(
        """
        SELECT
            (SELECT count(*) FROM areas_atendimento WHERE ativa) AS cidades,
            (SELECT count(*) FROM ocorrencias
             WHERE status <> 'duplicada'
               AND triagem_decisao IS DISTINCT FROM 'recusada') AS ocorrencias,
            (SELECT count(*) FROM ocorrencias
             WHERE status = 'aberta'
               AND triagem_decisao IS DISTINCT FROM 'recusada') AS abertas,
            (SELECT count(*) FROM ocorrencias
             WHERE status = 'resolvida'
               AND triagem_decisao IS DISTINCT FROM 'recusada') AS resolvidas
        """
    ).fetchone()

    por_mes = conn.execute(
        """
        SELECT to_char(serie.mes, 'Mon') AS mes,
               count(o.id_ocorrencia)::int AS total
        FROM generate_series(
            date_trunc('month', now()) - interval '5 months',
            date_trunc('month', now()),
            interval '1 month'
        ) AS serie(mes)
        LEFT JOIN ocorrencias o
          ON date_trunc('month', o.criado_em) = serie.mes
         AND o.status <> 'duplicada'
         AND o.triagem_decisao IS DISTINCT FROM 'recusada'
        GROUP BY serie.mes
        ORDER BY serie.mes
        """
    ).fetchall()

    return {
        "cidades": totais["cidades"],
        "ocorrencias": totais["ocorrencias"],
        "abertas": totais["abertas"],
        "resolvidas": totais["resolvidas"],
        "por_mes": por_mes,
    }


@router.get("/areas")
def listar_areas(conn=Depends(get_conn)):
    """Áreas onde é permitido registrar ocorrências, em GeoJSON (o front usa para
    centralizar o mapa e desenhar o contorno). O contorno vem levemente simplificado."""
    linhas = conn.execute(
        """
        SELECT id_area, nome, codigo_ibge, exige_residencia,
               ST_AsGeoJSON(ST_SimplifyPreserveTopology(geometria::geometry, 0.0003), 5) AS geojson
        FROM areas_atendimento
        WHERE ativa
        ORDER BY nome
        """
    ).fetchall()
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": json.loads(l["geojson"]),
                "properties": {
                    "id_area": l["id_area"],
                    "nome": l["nome"],
                    "codigo_ibge": l["codigo_ibge"],
                    "exige_residencia": l["exige_residencia"],
                },
            }
            for l in linhas
        ],
    }