-- O projeto não concede privilégios automáticos às tabelas novas: concede só ao papel
-- "authenticated". O acesso continua filtrado pelas políticas RLS (só as linhas do dono).
-- O papel "anon" não recebe acesso a nenhuma tabela.
grant usage on schema public to authenticated;
grant select, update on public.perfis to authenticated;
grant select, insert, update, delete on
  public.titulares, public.dependentes, public.despesas, public.anexos, public.limites,
  public.limites_adicionais, public.configuracoes, public.modelos_mapeamento
to authenticated;
revoke all on all tables in schema public from anon;
