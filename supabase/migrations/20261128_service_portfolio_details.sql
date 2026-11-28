-- VYRA HUB · Portfólio detalhado por serviço
alter table public.services
  add column if not exists introduction text,
  add column if not exists specifications text;

create table if not exists public.service_items (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  title text not null,
  description text,
  price numeric(12,2),
  price_label text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.service_gallery (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.service_items enable row level security;
alter table public.service_gallery enable row level security;

drop policy if exists "admin manages service items" on public.service_items;
create policy "admin manages service items"
  on public.service_items for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "clients read visible service items" on public.service_items;
create policy "clients read visible service items"
  on public.service_items for select
  using (
    exists (
      select 1 from public.services s
      where s.id = service_items.service_id
        and s.active = true
        and s.is_portfolio_visible = true
    )
  );

drop policy if exists "admin manages service gallery" on public.service_gallery;
create policy "admin manages service gallery"
  on public.service_gallery for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "clients read visible service gallery" on public.service_gallery;
create policy "clients read visible service gallery"
  on public.service_gallery for select
  using (
    exists (
      select 1 from public.services s
      where s.id = service_gallery.service_id
        and s.active = true
        and s.is_portfolio_visible = true
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-portfolio', 'service-portfolio', false, 15728640, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 15728640, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "admin uploads service portfolio images" on storage.objects;
create policy "admin uploads service portfolio images"
  on storage.objects for insert
  with check (bucket_id = 'service-portfolio' and public.is_admin());

drop policy if exists "admin deletes service portfolio images" on storage.objects;
create policy "admin deletes service portfolio images"
  on storage.objects for delete
  using (bucket_id = 'service-portfolio' and public.is_admin());

drop policy if exists "users read published service portfolio images" on storage.objects;
create policy "users read published service portfolio images"
  on storage.objects for select
  using (
    bucket_id = 'service-portfolio'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.service_gallery g
        join public.services s on s.id = g.service_id
        where g.storage_path = storage.objects.name
          and s.active = true
          and s.is_portfolio_visible = true
      )
    )
  );
