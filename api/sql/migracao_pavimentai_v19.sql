-- =====================================================================
-- PavimentAI - migração v19: aceite dos Termos de Uso e da Política de Privacidade
--   Guarda quando a pessoa aceitou os termos no cadastro (LGPD).
--   Contas criadas antes desta migração ficam com NULL: não há aceite registrado.
-- Pode rodar mais de uma vez sem estragar nada.
-- =====================================================================
BEGIN;

ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS termos_aceitos_em timestamptz;

COMMIT;
