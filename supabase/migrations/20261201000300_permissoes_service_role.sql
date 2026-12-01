-- O papel service_role (uso administrativo e testes; nunca no front-end) precisa de privilégios
-- explícitos neste projeto. Ele ignora a RLS por definição do Supabase.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
