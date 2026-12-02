-- VYRA HUB · Observações gerais por categoria do portfólio
alter table public.services
  add column if not exists general_observations text;
