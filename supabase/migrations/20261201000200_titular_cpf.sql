-- CPF do titular (relatório de IR) e CNPJs de empresas do titular/cônjuge/dependentes,
-- usados no alerta do FAQ (art. 21 da Portaria DGP/PF 3.255/2026: prestador vinculado).
alter table public.titulares add column cpf text;
alter table public.titulares add column cnpjs_vinculados text[] not null default '{}';
