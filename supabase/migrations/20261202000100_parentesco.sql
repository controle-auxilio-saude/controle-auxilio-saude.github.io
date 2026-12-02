-- Parentesco do dependente (para a escolha rápida "De quem é?": filho, filha, esposa, mãe, pai).
-- O enquadramento legal continua no campo "tipo" (IN 334/2026, art. 5º, II).
alter table public.dependentes add column parentesco text check (parentesco in ('filho', 'filha', 'esposa', 'mae', 'pai', 'outro'));
update public.dependentes set parentesco = 'mae' where parentesco is null and tipo = 'ascendente_1grau' and lower(nome) in ('mãe', 'mae');
update public.dependentes set parentesco = 'pai' where parentesco is null and tipo = 'ascendente_1grau' and lower(nome) = 'pai';
