-- =====================================================================
-- PavimentAI - migração v14: confirmações, envio com revisão e recursos
--   1) "Eu também vejo": cidadão confirma uma ocorrência já aberta (sem criar outra)
--   2) envio com revisão: a conta tem as ocorrências novas seguradas para análise
--      (reversível, a conta continua ativa)
--   3) recurso de conta suspensa: a pessoa contesta, e o gestor da cidade decide
-- Sinais automáticos não são guardados: são calculados na consulta do gestor.
-- Suspensão continua exclusivamente humana (v13).
-- Pode rodar mais de uma vez sem estragar nada.
-- =====================================================================
BEGIN;

-- 1) Confirmações ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.confirmacoes_ocorrencia (
    id_confirmacao bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_ocorrencia  bigint NOT NULL REFERENCES public.ocorrencias (id_ocorrencia) ON DELETE CASCADE,
    id_usuario     bigint NOT NULL REFERENCES public.usuarios (id_usuario) ON DELETE CASCADE,
    distancia_m    double precision,
    criada_em      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_confirmacao_unica UNIQUE (id_ocorrencia, id_usuario)
);
CREATE INDEX IF NOT EXISTS ix_confirmacao_ocorrencia ON public.confirmacoes_ocorrencia (id_ocorrencia);

-- 2) Envio com revisão ----------------------------------------------------
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS envio_com_revisao boolean NOT NULL DEFAULT false;

-- 3) Recursos de suspensão -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recursos_suspensao (
    id_recurso          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario          bigint NOT NULL REFERENCES public.usuarios (id_usuario) ON DELETE CASCADE,
    texto               varchar(1000) NOT NULL CHECK (length(btrim(texto)) >= 20),
    status              varchar(20) NOT NULL DEFAULT 'pendente'
                        CHECK (status IN ('pendente', 'aceito', 'negado')),
    resposta            varchar(1000),
    id_gestor_analista  bigint REFERENCES public.usuarios (id_usuario),
    criado_em           timestamptz NOT NULL DEFAULT now(),
    respondido_em       timestamptz,
    CONSTRAINT ck_recurso_resposta CHECK (
        (status = 'pendente' AND respondido_em IS NULL AND id_gestor_analista IS NULL)
        OR (status <> 'pendente' AND respondido_em IS NOT NULL AND id_gestor_analista IS NOT NULL)
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_recurso_pendente
    ON public.recursos_suspensao (id_usuario) WHERE status = 'pendente';

-- 4) Funções ----------------------------------------------------------------

-- Confirmar "Eu também vejo": cidadão, ocorrência aberta, de outra pessoa, e a até 50 m.
CREATE OR REPLACE FUNCTION public.confirmar_ocorrencia(
    p_usuario bigint, p_ocorrencia bigint, p_lat double precision, p_lon double precision)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    u public.usuarios%ROWTYPE;
    o public.ocorrencias%ROWTYPE;
    ponto geography;
    dist double precision;
    total integer;
BEGIN
    SELECT * INTO u FROM public.usuarios WHERE id_usuario = p_usuario;
    IF NOT FOUND OR u.papel <> 'cidadao' OR u.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão para confirmar' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO o FROM public.ocorrencias WHERE id_ocorrencia = p_ocorrencia;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'ocorrência não encontrada' USING ERRCODE = '02000';
    END IF;
    IF o.status <> 'aberta' THEN
        RAISE EXCEPTION 'só dá para confirmar ocorrências abertas' USING ERRCODE = '22023';
    END IF;
    IF o.id_usuario_criador = p_usuario THEN
        RAISE EXCEPTION 'você não pode confirmar a própria ocorrência' USING ERRCODE = '22023';
    END IF;

    ponto := ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography;
    dist := ST_Distance(o.localizacao, ponto);
    IF dist > 50 THEN
        RAISE EXCEPTION 'você precisa estar a até 50 m do problema para confirmar' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.confirmacoes_ocorrencia (id_ocorrencia, id_usuario, distancia_m)
    VALUES (p_ocorrencia, p_usuario, dist)
    ON CONFLICT (id_ocorrencia, id_usuario) DO NOTHING;

    SELECT count(*) INTO total FROM public.confirmacoes_ocorrencia WHERE id_ocorrencia = p_ocorrencia;
    RETURN total;
END $$;

-- Gestor liga ou desliga o envio com revisão de uma conta com atividade na cidade.
CREATE OR REPLACE FUNCTION public.gestao_definir_envio_revisao(
    p_gestor bigint, p_alvo bigint, p_ativo boolean, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    g public.usuarios%ROWTYPE;
    a public.usuarios%ROWTYPE;
    vinculo boolean;
BEGIN
    IF p_motivo IS NULL OR length(btrim(p_motivo)) < 10 THEN
        RAISE EXCEPTION 'informe o motivo (mínimo de 10 letras)' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO g FROM public.usuarios WHERE id_usuario = p_gestor;
    IF NOT FOUND OR g.papel <> 'gestor' OR g.id_area_gestao IS NULL OR g.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão de gestor' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO a FROM public.usuarios WHERE id_usuario = p_alvo FOR UPDATE;
    IF NOT FOUND OR a.papel <> 'cidadao' THEN
        RAISE EXCEPTION 'só contas de cidadão' USING ERRCODE = '42501';
    END IF;
    SELECT EXISTS (SELECT 1 FROM public.ocorrencias o
                    WHERE o.id_usuario_criador = p_alvo AND o.id_area = g.id_area_gestao)
      INTO vinculo;
    IF NOT vinculo THEN
        RAISE EXCEPTION 'este cidadão não tem atividade no seu município' USING ERRCODE = '42501';
    END IF;

    UPDATE public.usuarios SET envio_com_revisao = p_ativo WHERE id_usuario = p_alvo;
    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_gestor, CASE WHEN p_ativo THEN 'envio_revisao_ligado' ELSE 'envio_revisao_desligado' END,
            'usuarios', p_alvo, jsonb_build_object('motivo', btrim(p_motivo), 'area', g.id_area_gestao));
END $$;

-- Quem está suspensa abre um recurso. Só a conta suspensa, uma pendência por vez.
CREATE OR REPLACE FUNCTION public.abrir_recurso_suspensao(p_usuario bigint, p_texto text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    u public.usuarios%ROWTYPE;
    novo bigint;
BEGIN
    SELECT * INTO u FROM public.usuarios WHERE id_usuario = p_usuario FOR UPDATE;
    IF NOT FOUND OR u.status_conta <> 'suspensa' THEN
        RAISE EXCEPTION 'só contas suspensas podem abrir recurso' USING ERRCODE = '42501';
    END IF;
    IF p_texto IS NULL OR length(btrim(p_texto)) < 20 THEN
        RAISE EXCEPTION 'explique o recurso com pelo menos 20 letras' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.recursos_suspensao (id_usuario, texto)
    VALUES (p_usuario, btrim(p_texto))
    RETURNING id_recurso INTO novo;
    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_usuario, 'recurso_aberto', 'recursos_suspensao', novo, '{}'::jsonb);
    RETURN novo;
END $$;

-- Gestor responde o recurso de uma conta com atividade na própria cidade.
CREATE OR REPLACE FUNCTION public.gestao_responder_recurso(
    p_gestor bigint, p_recurso bigint, p_aceitar boolean, p_resposta text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    g public.usuarios%ROWTYPE;
    r public.recursos_suspensao%ROWTYPE;
    vinculo boolean;
BEGIN
    IF p_resposta IS NULL OR length(btrim(p_resposta)) < 10 THEN
        RAISE EXCEPTION 'escreva a resposta (mínimo de 10 letras)' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO g FROM public.usuarios WHERE id_usuario = p_gestor;
    IF NOT FOUND OR g.papel <> 'gestor' OR g.id_area_gestao IS NULL OR g.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão de gestor' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO r FROM public.recursos_suspensao WHERE id_recurso = p_recurso FOR UPDATE;
    IF NOT FOUND OR r.status <> 'pendente' THEN
        RAISE EXCEPTION 'recurso não está pendente' USING ERRCODE = '22023';
    END IF;
    SELECT EXISTS (SELECT 1 FROM public.ocorrencias o
                    WHERE o.id_usuario_criador = r.id_usuario AND o.id_area = g.id_area_gestao)
        OR EXISTS (SELECT 1 FROM public.denuncias_usuario d
                    WHERE d.id_usuario_denunciado = r.id_usuario AND d.id_area = g.id_area_gestao)
      INTO vinculo;
    IF NOT vinculo THEN
        RAISE EXCEPTION 'este recurso não é do seu município' USING ERRCODE = '42501';
    END IF;

    UPDATE public.recursos_suspensao
       SET status = CASE WHEN p_aceitar THEN 'aceito' ELSE 'negado' END,
           resposta = btrim(p_resposta), id_gestor_analista = p_gestor, respondido_em = now()
     WHERE id_recurso = p_recurso;

    IF p_aceitar THEN
        UPDATE public.usuarios SET status_conta = 'ativa'
         WHERE id_usuario = r.id_usuario AND status_conta = 'suspensa';
    END IF;

    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_gestor, CASE WHEN p_aceitar THEN 'recurso_aceito' ELSE 'recurso_negado' END,
            'recursos_suspensao', p_recurso,
            jsonb_build_object('id_usuario', r.id_usuario, 'area', g.id_area_gestao));
END $$;

-- 5) Permissões ------------------------------------------------------------
GRANT SELECT, INSERT ON public.confirmacoes_ocorrencia TO pavimentai_app;
GRANT SELECT ON public.recursos_suspensao TO pavimentai_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO pavimentai_app;

REVOKE ALL ON FUNCTION public.confirmar_ocorrencia(bigint, bigint, double precision, double precision) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gestao_definir_envio_revisao(bigint, bigint, boolean, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.abrir_recurso_suspensao(bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gestao_responder_recurso(bigint, bigint, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirmar_ocorrencia(bigint, bigint, double precision, double precision) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.gestao_definir_envio_revisao(bigint, bigint, boolean, text) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.abrir_recurso_suspensao(bigint, text) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.gestao_responder_recurso(bigint, bigint, boolean, text) TO pavimentai_app;

COMMIT;
