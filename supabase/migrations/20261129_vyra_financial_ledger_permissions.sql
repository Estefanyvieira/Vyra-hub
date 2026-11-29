-- Permite que a API administrativa do VYRA HUB consulte e grave o extrato
-- usando a chave secreta do servidor (service_role).
grant usage on schema public to service_role;
grant all privileges on table public.vyra_financial_entries to service_role;
