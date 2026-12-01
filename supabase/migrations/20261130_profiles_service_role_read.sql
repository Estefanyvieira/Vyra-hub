-- VYRA HUB: a API segura de gerenciamento de usuários consulta profiles
-- usando exclusivamente a chave secreta do servidor (service_role).
-- Não concede acesso à tabela para anon ou authenticated.
grant usage on schema public to service_role;
grant select, insert, update on table public.profiles to service_role;
