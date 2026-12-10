-- Perfil público dos padrinhos: foto, redes sociais e tops 10

alter table public.padrinhos
  add column if not exists foto_url text,
  add column if not exists redes jsonb not null default '{}'::jsonb,
  add column if not exists top_bandas text[] not null default '{}',
  add column if not exists top_albuns text[] not null default '{}',
  add column if not exists top_musicas text[] not null default '{}';

create index if not exists votos_atualizado_em_idx
  on public.votos (atualizado_em desc);
