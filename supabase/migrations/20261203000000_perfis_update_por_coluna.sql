-- Restringe o UPDATE do usuário na tabela perfis às colunas que o app altera de fato:
--   nome                 (src/features/config/Perfil.tsx)
--   onboarding_concluido (src/data/perfil.ts)
-- email é mantido pelo gatilho sincronizar_email_perfil (security definer) e updated_at pelo
-- gatilho tocar_updated_at; consentimento_lgpd_em é gravado só no cadastro (gatilho criar_perfil).
-- A RLS (política dono_altera) continua valendo: cada um só altera a própria linha.
--
-- Para desfazer:
--   revoke update (nome, onboarding_concluido) on public.perfis from authenticated;
--   grant update on public.perfis to authenticated;

revoke update on public.perfis from authenticated;
grant update (nome, onboarding_concluido) on public.perfis to authenticated;
