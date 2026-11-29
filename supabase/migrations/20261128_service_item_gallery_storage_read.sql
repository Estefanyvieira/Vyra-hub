-- VYRA HUB · Permite exibir imagens anexadas às opções dos serviços
-- O bucket é privado; imagens são carregadas por URLs assinadas.
drop policy if exists "users read published service item portfolio images" on storage.objects;
create policy "users read published service item portfolio images"
  on storage.objects for select
  using (
    bucket_id = 'service-portfolio'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.service_item_gallery g
        join public.service_items i on i.id = g.service_item_id
        join public.services s on s.id = i.service_id
        where g.storage_path = storage.objects.name
          and s.active = true
          and s.is_portfolio_visible = true
      )
    )
  );
