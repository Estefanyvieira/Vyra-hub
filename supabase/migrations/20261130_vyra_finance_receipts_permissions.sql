-- Permite que a API administrativa do Financeiro VYRA consulte os recebimentos pagos do módulo 06.
-- O acesso é concedido somente à função service_role, nunca ao navegador/anon/authenticated.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON TABLE public.financial_transactions TO service_role;
GRANT SELECT ON TABLE public.clients TO service_role;
