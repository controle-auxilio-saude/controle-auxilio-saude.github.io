-- Esquema inicial — Controle de Despesas do Auxílio Saúde
-- Todas as tabelas têm dono (user_id) e Row Level Security: cada usuário vê só os próprios dados.
-- Colunas updated_at (definida pelo servidor) e deleted (marca de exclusão) servem à sincronização offline.

create or replace function public.tocar_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Perfil (nome e e-mail vindos do cadastro)
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  consentimento_lgpd_em timestamptz,
  onboarding_concluido boolean not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, email, consentimento_lgpd_em)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    coalesce(new.email, ''),
    case when (new.raw_user_meta_data ->> 'consentimento_lgpd') = 'true' then now() end
  );
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Mantém o e-mail do perfil igual ao do Auth após a troca de e-mail
create or replace function public.sincronizar_email_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.perfis set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end $$;

create trigger ao_trocar_email after update of email on auth.users
  for each row execute function public.sincronizar_email_perfil();

-- ---------------------------------------------------------------------------
-- Titular — IN 334/2026, art. 5º, I (situação) e art. 4º (renúncia ao per capita)
-- ---------------------------------------------------------------------------
create table public.titulares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  matricula text,
  situacao text not null default 'ativo' check (situacao in ('ativo', 'inativo', 'cedido', 'pensionista')),
  renuncia_per_capita boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Dependentes — IN 334/2026, art. 5º, II
-- ---------------------------------------------------------------------------
create table public.dependentes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null,
  cpf text,
  data_nascimento date,
  tipo text not null check (tipo in ('conjuge', 'ex_conjuge_pensao', 'filho', 'enteado_tutelado_guarda', 'ascendente_1grau', 'tutela_curatela_guarda')),
  invalido_pcd boolean not null default false,
  estudante boolean not null default false,
  observacoes text,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.dependentes (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Despesas
-- ---------------------------------------------------------------------------
create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  beneficiario_id uuid references public.dependentes (id) on delete set null, -- null = titular
  data_despesa date not null,
  competencia text not null check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  categoria text not null,
  subcategoria text,
  prestador_nome text,
  prestador_doc text,
  prestador_tipo text check (prestador_tipo in ('PF', 'PJ')),
  prestador_registro text,
  numero_documento text,
  valor_pago numeric(12, 2) not null check (valor_pago >= 0),
  valor_solicitado numeric(12, 2) check (valor_solicitado >= 0),
  valor_reembolsado numeric(12, 2) check (valor_reembolsado >= 0),
  valor_glosado numeric(12, 2) check (valor_glosado >= 0),
  -- Comunicado de Fases das Solicitações de Reembolso
  status text not null default 'lancado' check (status in ('lancado', 'recepcionado', 'em_analise', 'analisado', 'liberado', 'cancelado')),
  glosa text check (glosa in ('parcial', 'total')),
  motivo_glosa text,
  protocolo text,
  numero_reembolso text,
  data_solicitacao date,
  -- IN 334/2026, art. 7º, parágrafo único
  exterior boolean not null default false,
  moeda text,
  valor_original numeric(14, 2),
  taxa_cambio numeric(14, 6),
  data_conversao date,
  checklist jsonb not null default '{}'::jsonb,
  observacoes text,
  lote_id uuid,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.despesas (user_id, updated_at);
create index on public.despesas (user_id, competencia);

-- ---------------------------------------------------------------------------
-- Anexos (metadados; o arquivo fica no bucket privado "anexos/<user_id>/...")
-- ---------------------------------------------------------------------------
create table public.anexos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  despesa_id uuid not null references public.despesas (id) on delete cascade,
  storage_path text not null,
  nome text not null,
  mime text,
  tamanho integer,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false,
  constraint anexo_na_pasta_do_dono check (split_part(storage_path, '/', 1) = user_id::text)
);
create index on public.anexos (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Histórico de limites — IN 334/2026, art. 10, § 1º (Redação dada pela IN 345): valor e data de início
-- ---------------------------------------------------------------------------
create table public.limites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  valor numeric(12, 2) not null check (valor >= 0),
  inicio_vigencia date not null,
  fonte text,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.limites (user_id, updated_at);

-- Limite adicional do último bimestre — IN 334/2026, art. 10, §§ 4º a 7º
create table public.limites_adicionais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ano integer not null,
  valor numeric(12, 2) not null check (valor >= 0),
  ato text,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.limites_adicionais (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Configurações do usuário
-- ---------------------------------------------------------------------------
create table public.configuracoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  data_inicial date,
  ano_base_ir integer,
  irpf jsonb not null default '{}'::jsonb,
  preferencias jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

-- Modelos de mapeamento da importação
create table public.modelos_mapeamento (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null,
  mapeamento jsonb not null,
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index on public.modelos_mapeamento (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- updated_at automático + RLS
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['perfis', 'titulares', 'dependentes', 'despesas', 'anexos', 'limites', 'limites_adicionais', 'configuracoes', 'modelos_mapeamento'] loop
    execute format('create trigger tocar_updated_at before insert or update on public.%I for each row execute function public.tocar_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;

  foreach t in array array['titulares', 'dependentes', 'despesas', 'anexos', 'limites', 'limites_adicionais', 'configuracoes', 'modelos_mapeamento'] loop
    execute format('create policy dono_le on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy dono_insere on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_altera on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_exclui on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

create policy dono_le on public.perfis for select to authenticated using (id = (select auth.uid()));
create policy dono_altera on public.perfis for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- O beneficiário de uma despesa precisa ser dependente do mesmo dono
create or replace function public.checar_beneficiario() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.beneficiario_id is not null and not exists (
    select 1 from public.dependentes d where d.id = new.beneficiario_id and d.user_id = new.user_id
  ) then
    raise exception 'beneficiário inválido';
  end if;
  return new;
end $$;
create trigger checar_beneficiario before insert or update on public.despesas
  for each row execute function public.checar_beneficiario();

-- ---------------------------------------------------------------------------
-- Storage: bucket privado "anexos", organizado por user_id
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 10485760)
on conflict (id) do update set public = false;

create policy anexos_dono_le on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_insere on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_altera on storage.objects for update to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy anexos_dono_exclui on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Excluir a própria conta e todos os dados (LGPD). Os arquivos do Storage são
-- apagados pelo app antes desta chamada; as tabelas caem em cascata.
-- ---------------------------------------------------------------------------
create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
