alter table public.services
add column if not exists packages jsonb not null default '[]'::jsonb;

update public.services
set packages = '[{"id":"photo-essential","name":"Essencial","price":"20 fotos","description":"Registros objetivos"},{"id":"photo-complete","name":"Completo","price":"30 fotos","description":"Mais variedade de poses"},{"id":"photo-special","name":"Especial","price":"40 fotos","description":"Registro mais amplo e diversificado"}]'::jsonb
where jsonb_array_length(packages) = 0
  and (lower(category) like '%foto%' or lower(category) like '%sess%');

update public.services
set packages = '[{"id":"design-single-feed","name":"Arte estática para feed","price":"R$ 50","description":"Uma peça visual personalizada para o feed."},{"id":"design-story","name":"Arte para story","price":"R$ 30","description":"Criação de uma peça vertical para stories."},{"id":"design-story-adaptation","name":"Adaptação para story","price":"R$ 15","description":"Adaptação de uma arte já criada para o formato vertical."},{"id":"design-carousel-3-5","name":"Carrossel · 3 a 5 páginas","price":"R$ 90","description":"Conteúdo visual dividido em até cinco páginas."},{"id":"design-carousel-6-8","name":"Carrossel · 6 a 8 páginas","price":"R$ 130","description":"Mais espaço para desenvolver e aprofundar o conteúdo."},{"id":"design-carousel-9-10","name":"Carrossel · 9 a 10 páginas","price":"R$ 160","description":"Uma sequência completa para contar sua história."},{"id":"design-reels-cover","name":"Capa para Reels","price":"R$ 25","description":"Capa personalizada para valorizar seus vídeos."},{"id":"design-monthly-essential","name":"Essencial","price":"R$ 350/mês","description":"6 artes estáticas e 2 adaptações para stories."},{"id":"design-monthly-presence","name":"Presença","price":"R$ 550/mês","description":"8 artes estáticas, 2 carrosséis de até 5 páginas e 4 adaptações para stories."},{"id":"design-monthly-highlight","name":"Destaque","price":"R$ 750/mês","description":"12 artes estáticas, 3 carrosséis de até 5 páginas e 6 adaptações para stories."}]'::jsonb
where jsonb_array_length(packages) = 0
  and (lower(category) like '%post%' or lower(category) like '%arte%' or lower(category) like '%design%');
