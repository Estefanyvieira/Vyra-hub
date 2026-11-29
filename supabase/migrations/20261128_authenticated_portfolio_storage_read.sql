-- VYRA HUB · Permite que clientes autenticados visualizem as imagens do portfólio.
-- As imagens deste bucket são materiais de apresentação publicados pela VYRA.
-- A autorização não depende de consultas às tabelas de galeria dentro da policy,
-- evitando bloqueios causados pelo RLS dessas tabelas ao gerar URLs assinadas.

drop policy if exists "authenticated users read portfolio images"
on storage.objects;

create policy "authenticated users read portfolio images"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'service-portfolio'
);
