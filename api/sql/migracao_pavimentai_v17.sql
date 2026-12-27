

-- =====================================================================
-- PavimentAI - migração v13: segurança da comunidade e perfil
--   1) denúncias de contas feitas por cidadãos contra o autor de uma ocorrência
--   2) gestor suspende cidadão da própria cidade (motivo obrigatório, auditado)
--   3) administrador reativa a conta
--   4) foto de perfil
-- A conexão pública (pavimentai_app) perde o poder de mudar status_conta:
-- agora só pode ativar uma conta pendente (confirmação de e-mail) e suspender
-- ou reativar passa por funções que checam papel, município e motivo.
-- Pode rodar mais de uma vez sem estragar nada.
-- =====================================================================
BEGIN;

-- 1) Foto de perfil ---------------------------------------------------
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS id_midia_perfil bigint
        REFERENCES public.midias (id_midia) ON DELETE SET NULL;

ALTER TABLE public.midias DROP CONSTRAINT IF EXISTS midias_origem_check;
ALTER TABLE public.midias ADD CONSTRAINT midias_origem_check
    CHECK (origem IN ('foto_cidadao', 'frame_veiculo', 'foto_gestao', 'foto_perfil'));

-- 2) Denúncias de contas ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.denuncias_usuario (
    id_denuncia            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario_denunciado  bigint NOT NULL REFERENCES public.usuarios (id_usuario) ON DELETE CASCADE,
    id_usuario_denunciante bigint NOT NULL REFERENCES public.usuarios (id_usuario) ON DELETE CASCADE,
    id_ocorrencia          bigint NOT NULL REFERENCES public.ocorrencias (id_ocorrencia) ON DELETE CASCADE,
    id_area                integer NOT NULL REFERENCES public.areas_atendimento (id_area),
    motivo                 varchar(30) NOT NULL
                           CHECK (motivo IN ('spam', 'conteudo_falso', 'foto_repetida', 'ofensivo', 'outro')),
    descricao              varchar(500),
    status                 varchar(20) NOT NULL DEFAULT 'pendente'
                           CHECK (status IN ('pendente', 'acolhida', 'arquivada')),
    id_gestor_analista     bigint REFERENCES public.usuarios (id_usuario),
    resultado_motivo       varchar(500),
    criada_em              timestamptz NOT NULL DEFAULT now(),
    analisada_em           timestamptz,
    CONSTRAINT ck_denuncia_nao_propria CHECK (id_usuario_denunciado <> id_usuario_denunciante),
    CONSTRAINT ck_denuncia_analise CHECK (
        (status = 'pendente' AND analisada_em IS NULL AND id_gestor_analista IS NULL)
        OR (status <> 'pendente' AND analisada_em IS NOT NULL AND id_gestor_analista IS NOT NULL)
    )
);

-- Uma pessoa não empilha denúncias pendentes contra a mesma conta.
CREATE UNIQUE INDEX IF NOT EXISTS uq_denuncia_pendente
    ON public.denuncias_usuario (id_usuario_denunciante, id_usuario_denunciado)
    WHERE status = 'pendente';
CREATE INDEX IF NOT EXISTS ix_denuncia_area_status
    ON public.denuncias_usuario (id_area, status);

-- 3) Permissões da conexão pública ------------------------------------
REVOKE UPDATE (status_conta) ON public.usuarios FROM pavimentai_app;
GRANT UPDATE (id_midia_perfil) ON public.usuarios TO pavimentai_app;
GRANT SELECT, INSERT ON public.denuncias_usuario TO pavimentai_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO pavimentai_app;

-- 4) Funções que concentram as regras sensíveis ------------------------

-- Confirmação de e-mail: só leva conta pendente para ativa.
CREATE OR REPLACE FUNCTION public.ativar_conta_verificada(p_id bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    UPDATE public.usuarios SET status_conta = 'ativa'
    WHERE id_usuario = p_id AND status_conta = 'pendente';
END $$;

-- Gestor suspende cidadão que tenha atividade no próprio município.
CREATE OR REPLACE FUNCTION public.gestao_suspender_conta(p_gestor bigint, p_alvo bigint, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    g public.usuarios%ROWTYPE;
    a public.usuarios%ROWTYPE;
    vinculo boolean;
BEGIN
    IF p_motivo IS NULL OR length(btrim(p_motivo)) < 10 THEN
        RAISE EXCEPTION 'informe o motivo da suspensão (mínimo de 10 letras)' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO g FROM public.usuarios WHERE id_usuario = p_gestor;
    IF NOT FOUND OR g.papel <> 'gestor' OR g.id_area_gestao IS NULL OR g.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão de gestor' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO a FROM public.usuarios WHERE id_usuario = p_alvo FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'usuário inexistente' USING ERRCODE = '02000';
    END IF;
    IF a.papel <> 'cidadao' THEN
        RAISE EXCEPTION 'só contas de cidadão podem ser suspensas por gestor' USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (SELECT 1 FROM public.ocorrencias o
                    WHERE o.id_usuario_criador = p_alvo AND o.id_area = g.id_area_gestao)
        OR EXISTS (SELECT 1 FROM public.denuncias_usuario d
                    WHERE d.id_usuario_denunciado = p_alvo AND d.id_area = g.id_area_gestao)
      INTO vinculo;
    IF NOT vinculo THEN
        RAISE EXCEPTION 'este cidadão não tem atividade no seu município' USING ERRCODE = '42501';
    END IF;

    IF a.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'a conta não está ativa (status atual: %)', a.status_conta USING ERRCODE = '22023';
    END IF;

    UPDATE public.usuarios SET status_conta = 'suspensa' WHERE id_usuario = p_alvo;
    UPDATE public.sessoes SET revogada_em = now()
     WHERE id_usuario = p_alvo AND revogada_em IS NULL;

    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_gestor, 'conta_suspensa', 'usuarios', p_alvo,
            jsonb_build_object('motivo', btrim(p_motivo), 'area', g.id_area_gestao));
END $$;

-- Administrador reativa conta suspensa (é a única forma de reverter).
CREATE OR REPLACE FUNCTION public.admin_reativar_conta(p_admin bigint, p_alvo bigint, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    ad public.usuarios%ROWTYPE;
    a public.usuarios%ROWTYPE;
BEGIN
    IF p_motivo IS NULL OR length(btrim(p_motivo)) < 10 THEN
        RAISE EXCEPTION 'informe o motivo da reativação (mínimo de 10 letras)' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO ad FROM public.usuarios WHERE id_usuario = p_admin;
    IF NOT FOUND OR ad.papel <> 'admin' OR ad.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão de administrador' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO a FROM public.usuarios WHERE id_usuario = p_alvo FOR UPDATE;
    IF NOT FOUND OR a.status_conta <> 'suspensa' THEN
        RAISE EXCEPTION 'a conta não está suspensa' USING ERRCODE = '22023';
    END IF;

    UPDATE public.usuarios SET status_conta = 'ativa' WHERE id_usuario = p_alvo;
    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_admin, 'conta_reativada', 'usuarios', p_alvo, jsonb_build_object('motivo', btrim(p_motivo)));
END $$;

-- Gestor analisa denúncia da própria cidade: acolhe ou arquiva.
CREATE OR REPLACE FUNCTION public.gestao_analisar_denuncia(
    p_gestor bigint, p_denuncia bigint, p_resultado text, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    g public.usuarios%ROWTYPE;
    d public.denuncias_usuario%ROWTYPE;
BEGIN
    IF p_resultado NOT IN ('acolhida', 'arquivada') THEN
        RAISE EXCEPTION 'resultado inválido' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO g FROM public.usuarios WHERE id_usuario = p_gestor;
    IF NOT FOUND OR g.papel <> 'gestor' OR g.id_area_gestao IS NULL OR g.status_conta <> 'ativa' THEN
        RAISE EXCEPTION 'sem permissão de gestor' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO d FROM public.denuncias_usuario WHERE id_denuncia = p_denuncia FOR UPDATE;
    IF NOT FOUND OR d.id_area <> g.id_area_gestao THEN
        RAISE EXCEPTION 'denúncia não encontrada no seu município' USING ERRCODE = '42501';
    END IF;
    IF d.status <> 'pendente' THEN
        RAISE EXCEPTION 'esta denúncia já foi analisada' USING ERRCODE = '22023';
    END IF;

    UPDATE public.denuncias_usuario
       SET status = p_resultado, id_gestor_analista = p_gestor, analisada_em = now(),
           resultado_motivo = NULLIF(btrim(p_motivo), '')
     WHERE id_denuncia = p_denuncia;

    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_gestor, 'denuncia_analisada', 'denuncias_usuario', p_denuncia,
            jsonb_build_object('resultado', p_resultado, 'area', g.id_area_gestao));
END $$;

-- Quem executa estas funções é só a conexão que deve (sem PUBLIC).
REVOKE ALL ON FUNCTION public.ativar_conta_verificada(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gestao_suspender_conta(bigint, bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_reativar_conta(bigint, bigint, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.gestao_analisar_denuncia(bigint, bigint, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ativar_conta_verificada(bigint) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.gestao_suspender_conta(bigint, bigint, text) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.gestao_analisar_denuncia(bigint, bigint, text, text) TO pavimentai_app;
GRANT EXECUTE ON FUNCTION public.admin_reativar_conta(bigint, bigint, text) TO pavimentai_admin;

COMMIT;
