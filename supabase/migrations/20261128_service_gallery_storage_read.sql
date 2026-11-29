drop policy if exists "users read published service portfolio images"
on storage.objects;

create policy "users read published service portfolio images"
on storage.objects
for select
using (
  bucket_id = 'service-portfolio'
  and (
    public.is_admin()
    or exists (
      select 1
      from public.service_gallery g
      join public.services s
        on s.id = g.service_id
      where g.storage_path = storage.objects.name
        and s.active = true
        and s.is_portfolio_visible = true
    )
  )
);
