-- VYRA HUB · Vincula roteiros publicados aos itens do calendário
alter table public.posts
  add column if not exists briefing_id uuid references public.briefings(id) on delete set null,
  add column if not exists briefing_video_id text;

drop index if exists public.posts_briefing_video_id_unique;
create unique index posts_briefing_video_id_unique
  on public.posts(briefing_video_id);
