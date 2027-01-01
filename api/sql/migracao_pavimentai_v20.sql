-- PavimentAI - migração v20: ações do admin sobre cidadãos (item 50) e leitura da auditoria (item 52)
-- Pode rodar mais de uma vez.
BEGIN;

CREATE OR REPLACE FUNCTION public.admin_bloquear_conta(p_admin bigint, p_alvo bigint, p_status text, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    a public.usuarios%ROWTYPE;
BEGIN
    IF p_status NOT IN ('suspensa', 'desativada') THEN
        RAISE EXCEPTION 'situação inválida' USING ERRCODE = '22023';
    END IF;
    IF p_status = 'suspensa' AND length(btrim(coalesce(p_motivo, ''))) < 10 THEN
        RAISE EXCEPTION 'informe o motivo da suspensão (mínimo de 10 letras)' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.usuarios
                    WHERE id_usuario = p_admin AND papel = 'admin' AND status_conta = 'ativa') THEN
        RAISE EXCEPTION 'sem permissão de administrador' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO a FROM public.usuarios WHERE id_usuario = p_alvo FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'usuário inexistente' USING ERRCODE = '02000';
    END IF;
    IF a.papel <> 'cidadao' THEN
        RAISE EXCEPTION 'esta ação só vale para contas de cidadão' USING ERRCODE = '42501';
    END IF;
    IF a.status_conta = p_status OR (p_status = 'suspensa' AND a.status_conta <> 'ativa') THEN
        RAISE EXCEPTION 'ação não permitida para conta %', a.status_conta USING ERRCODE = '22023';
    END IF;

    UPDATE public.usuarios SET status_conta = p_status WHERE id_usuario = p_alvo;
    UPDATE public.sessoes SET revogada_em = now() WHERE id_usuario = p_alvo AND revogada_em IS NULL;
    INSERT INTO public.auditoria (id_usuario, acao, entidade_afetada, id_registro_afetado, detalhes)
    VALUES (p_admin,
            CASE p_status WHEN 'suspensa' THEN 'conta_suspensa' ELSE 'conta_cidadao_desativada_pelo_admin' END,
            'usuarios', p_alvo,
            CASE WHEN btrim(coalesce(p_motivo, '')) <> '' THEN jsonb_build_object('motivo', btrim(p_motivo)) END);
END $$;

REVOKE ALL ON FUNCTION public.admin_bloquear_conta(bigint, bigint, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_bloquear_conta(bigint, bigint, text, text) TO pavimentai_admin;
GRANT SELECT ON public.auditoria TO pavimentai_admin;

COMMIT;
