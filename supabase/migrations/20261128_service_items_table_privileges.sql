-- VYRA HUB · Concede privilégios SQL para a tabela de opções do portfólio
grant select, insert, update, delete
on table public.service_items
to authenticated;
