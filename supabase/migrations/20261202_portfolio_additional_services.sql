alter table public.services
add column if not exists additional_services jsonb not null default '[]'::jsonb;
