-- Vários titulares do auxílio na mesma conta (ex.: o casal), cada um com despesas, recebimentos e
-- verba extra próprios; a visão "Família" soma todos (D-035).
--
-- O que faz:
--   1. titulares: deixa de ser um por conta; ganha nome (editável) e ordem (0 = titular principal).
--   2. despesas, recebimentos e limites_adicionais: ganham titular_id. NULL = titular principal,
--      assim tudo o que já existe continua do titular principal e versões antigas do app
--      (que não mandam titular_id) seguem funcionando.
--   O histórico de limites continua um só: o valor fixado pelo ato do DG vale para todos os titulares,
--   e cada titular tem o próprio teto mensal calculado com ele.
--   Sem chave estrangeira em titular_id de propósito: um aparelho offline pode criar um titular
--   padrão que depois é descartado; o app trata id desconhecido como titular principal.
--
-- Impacto: só acrescenta colunas e remove a restrição "um titular por conta". Nenhum dado é alterado.
--
-- Para desfazer (só se ninguém tiver cadastrado um segundo titular):
--   drop index if exists public.despesas_user_titular_idx;
--   drop index if exists public.recebimentos_user_titular_idx;
--   alter table public.limites_adicionais drop column titular_id;
--   alter table public.recebimentos drop column titular_id;
--   alter table public.despesas drop column titular_id;
--   drop index if exists public.titulares_user_updated_idx;
--   alter table public.titulares drop column ordem, drop column nome;
--   alter table public.titulares add constraint titulares_user_id_key unique (user_id);

alter table public.titulares drop constraint if exists titulares_user_id_key;
alter table public.titulares
  add column nome text check (nome is null or char_length(nome) <= 60),
  add column ordem smallint not null default 0;
create index titulares_user_updated_idx on public.titulares (user_id, updated_at);

alter table public.despesas add column titular_id uuid;
alter table public.recebimentos add column titular_id uuid;
alter table public.limites_adicionais add column titular_id uuid;

create index despesas_user_titular_idx on public.despesas (user_id, titular_id);
create index recebimentos_user_titular_idx on public.recebimentos (user_id, titular_id);
