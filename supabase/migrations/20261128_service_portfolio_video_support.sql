-- VYRA HUB · Permite vídeos demonstrativos no portfólio
-- Mantém o bucket privado e amplia os formatos aceitos.
update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm'
    ]
where id = 'service-portfolio';
