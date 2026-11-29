-- VYRA HUB · Corrige privilégios SQL das galerias do portfólio.
-- RLS continua controlando quais registros cada usuário pode consultar ou alterar.
-- Estes GRANTs liberam o acesso à tabela; as policies existentes aplicam as regras.

grant select, insert, update, delete
on table public.service_gallery
to authenticated;

grant select, insert, update, delete
on table public.service_item_gallery
to authenticated;
