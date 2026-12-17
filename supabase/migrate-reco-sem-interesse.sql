-- Álbuns marcados como "sem interesse" na seção de recomendações (camada 1).

create table if not exists public.reco_sem_interesse (
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  album_id uuid not null references public.albuns (id) on delete cascade,
  motivo text null check (
    motivo is null
    or motivo in ('ja_ouvi', 'nao_curto_estilo', 'outro', 'nenhum')
  ),
  criado_em timestamptz not null default now(),
  primary key (padrinho_id, album_id)
);

create index if not exists reco_sem_interesse_album_idx
  on public.reco_sem_interesse (album_id);

-- RLS on + sem grants a anon/authenticated: cliente não lê nem escreve.
-- Escrita só via API server (service_role) com padrinho_id = session.sub
-- (nunca do body). Preferência individual ("não curto o estilo").
alter table public.reco_sem_interesse enable row level security;
revoke all on public.reco_sem_interesse from anon, authenticated;
grant all on public.reco_sem_interesse to service_role;
