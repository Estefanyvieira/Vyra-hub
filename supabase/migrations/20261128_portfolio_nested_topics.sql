-- VYRA HUB · Tópicos gerais, tópicos por serviço, preços promocionais e galerias por tópico
alter table public.services
  add column if not exists promo_original_price numeric(12,2),
  add column if not exists promo_price numeric(12,2);

alter table public.service_items
  add column if not exists promo_original_price numeric(12,2),
  add column if not exists promo_price numeric(12,2);

create table if not exists public.portfolio_topics (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  price numeric(12,2),
  price_label text,
  promo_original_price numeric(12,2),
  promo_price numeric(12,2),
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.portfolio_topic_gallery (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.portfolio_topics(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.service_item_gallery (
  id uuid primary key default gen_random_uuid(),
  service_item_id uuid not null references public.service_items(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.portfolio_topics enable row level security;
alter table public.portfolio_topic_gallery enable row level security;
alter table public.service_item_gallery enable row level security;

drop policy if exists "admin manages portfolio topics" on public.portfolio_topics;
create policy "admin manages portfolio topics" on public.portfolio_topics
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "clients read portfolio topics" on public.portfolio_topics;
create policy "clients read portfolio topics" on public.portfolio_topics
  for select using (true);

drop policy if exists "admin manages portfolio topic gallery" on public.portfolio_topic_gallery;
create policy "admin manages portfolio topic gallery" on public.portfolio_topic_gallery
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "clients read portfolio topic gallery" on public.portfolio_topic_gallery;
create policy "clients read portfolio topic gallery" on public.portfolio_topic_gallery
  for select using (true);

drop policy if exists "admin manages service item gallery" on public.service_item_gallery;
create policy "admin manages service item gallery" on public.service_item_gallery
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "clients read visible service item gallery" on public.service_item_gallery;
create policy "clients read visible service item gallery" on public.service_item_gallery
  for select using (
    exists (
      select 1 from public.service_items i
      join public.services s on s.id = i.service_id
      where i.id = service_item_gallery.service_item_id
        and s.active = true and s.is_portfolio_visible = true
    )
  );
