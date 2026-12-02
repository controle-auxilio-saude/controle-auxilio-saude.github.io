-- Valores recebidos do auxílio-saúde (controle pessoal): data, valor e forma do recebimento.
create table public.recebimentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data_recebimento date not null,
  valor numeric(12, 2) not null check (valor >= 0),
  forma text not null check (forma in ('contracheque', 'ted', 'ordem_bancaria', 'outro')),
  competencia_referencia text check (competencia_referencia is null or competencia_referencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  observacoes text,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.recebimentos (user_id, updated_at);

create trigger tocar_updated_at before insert or update on public.recebimentos for each row execute function public.tocar_updated_at();
alter table public.recebimentos enable row level security;
alter table public.recebimentos force row level security;
create policy dono_le on public.recebimentos for select to authenticated using (user_id = (select auth.uid()));
create policy dono_insere on public.recebimentos for insert to authenticated with check (user_id = (select auth.uid()));
create policy dono_altera on public.recebimentos for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy dono_exclui on public.recebimentos for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.recebimentos to authenticated;
grant all on public.recebimentos to service_role;
