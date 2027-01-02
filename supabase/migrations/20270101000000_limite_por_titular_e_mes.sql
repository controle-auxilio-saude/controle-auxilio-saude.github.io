-- Limite mensal alterável pelo usuário, por titular e por mês (D-037).
--   titular_id: null = vale para todos os titulares (como era); preenchido = só daquele titular.
--   so_mes: false = vale do mês de início em diante (como era); true = vale só no mês de início.
--   so_mes aceita null (= false): o app envia limites antigos, sem o campo, junto com novos.
-- Impacto: só acrescenta duas colunas. Nenhum limite existente muda.
-- Para desfazer (apaga as marcas de limite por titular/mês):
--   alter table public.limites drop column so_mes, drop column titular_id;

alter table public.limites
  add column titular_id uuid,
  add column so_mes boolean default false;
