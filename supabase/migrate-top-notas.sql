-- Notas que um padrinho dá ao top 5 de outro padrinho

create table if not exists public.top_notas (
  id uuid primary key default gen_random_uuid(),
  alvo_id uuid not null references public.padrinhos (id) on delete cascade,
  autor_id uuid not null references public.padrinhos (id) on delete cascade,
  tipo text not null check (tipo in ('bandas', 'albuns', 'musicas')),
  nota numeric(3, 1) not null check (nota >= 0 and nota <= 10),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (alvo_id, autor_id, tipo),
  check (alvo_id <> autor_id)
);

create index if not exists top_notas_alvo_idx
  on public.top_notas (alvo_id, tipo);

drop trigger if exists top_notas_atualizado_em on public.top_notas;
create trigger top_notas_atualizado_em
  before update on public.top_notas
  for each row execute function public.set_atualizado_em();

alter table public.top_notas enable row level security;
revoke all on public.top_notas from anon, authenticated;
grant all on public.top_notas to service_role;
