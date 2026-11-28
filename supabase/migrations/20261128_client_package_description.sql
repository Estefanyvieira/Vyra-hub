-- Descrição livre do que está incluso em cada pacote mensal.
alter table public.client_packages
add column if not exists description text;
