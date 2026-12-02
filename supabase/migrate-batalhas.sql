-- Batalhas: 24 → 12 → 6 → top 3 por votos → 1 campeão (final tripla)

create table if not exists public.batalhas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null check (char_length(titulo) between 3 and 120),
  criador_id uuid not null references public.padrinhos (id) on delete restrict,
  encerramento_em timestamptz not null,
  rodada_atual smallint not null default 1
    check (rodada_atual between 1 and 3),
  status text not null default 'ativa'
    check (status in ('ativa', 'encerrada')),
  rodada_inicio_em timestamptz not null default now(),
  rodada_fim_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists batalhas_status_idx on public.batalhas (status);
create index if not exists batalhas_criado_em_idx on public.batalhas (criado_em desc);
create index if not exists batalhas_criador_idx on public.batalhas (criador_id);

-- No máximo uma batalha ativa
create unique index if not exists batalhas_uma_ativa_idx
  on public.batalhas (status)
  where status = 'ativa';

create table if not exists public.batalha_itens (
  id uuid primary key default gen_random_uuid(),
  batalha_id uuid not null references public.batalhas (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  imagem_url text,
  ordem int not null check (ordem >= 0),
  unique (batalha_id, ordem)
);

create index if not exists batalha_itens_batalha_idx on public.batalha_itens (batalha_id);

create table if not exists public.batalha_confrontos (
  id uuid primary key default gen_random_uuid(),
  batalha_id uuid not null references public.batalhas (id) on delete cascade,
  rodada smallint not null check (rodada between 1 and 3),
  ordem int not null check (ordem >= 0),
  item_a_id uuid not null references public.batalha_itens (id) on delete restrict,
  item_b_id uuid not null references public.batalha_itens (id) on delete restrict,
  -- Terceiro finalista (só na final)
  item_c_id uuid references public.batalha_itens (id) on delete restrict,
  vencedor_id uuid references public.batalha_itens (id) on delete restrict,
  unique (batalha_id, rodada, ordem),
  check (item_a_id <> item_b_id),
  check (
    item_c_id is null
    or (item_c_id <> item_a_id and item_c_id <> item_b_id)
  )
);

create index if not exists batalha_confrontos_batalha_idx
  on public.batalha_confrontos (batalha_id, rodada);

create table if not exists public.batalha_votos (
  id uuid primary key default gen_random_uuid(),
  confronto_id uuid not null references public.batalha_confrontos (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  item_id uuid not null references public.batalha_itens (id) on delete cascade,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (confronto_id, padrinho_id)
);

create index if not exists batalha_votos_confronto_idx on public.batalha_votos (confronto_id);
create index if not exists batalha_votos_padrinho_idx on public.batalha_votos (padrinho_id);

drop trigger if exists batalhas_atualizado_em on public.batalhas;
create trigger batalhas_atualizado_em
  before update on public.batalhas
  for each row execute function public.set_atualizado_em();

drop trigger if exists batalha_votos_atualizado_em on public.batalha_votos;
create trigger batalha_votos_atualizado_em
  before update on public.batalha_votos
  for each row execute function public.set_atualizado_em();

alter table public.batalhas enable row level security;
alter table public.batalha_itens enable row level security;
alter table public.batalha_confrontos enable row level security;
alter table public.batalha_votos enable row level security;

revoke all on public.batalhas from anon, authenticated;
revoke all on public.batalha_itens from anon, authenticated;
revoke all on public.batalha_confrontos from anon, authenticated;
revoke all on public.batalha_votos from anon, authenticated;

grant all on public.batalhas to service_role;
grant all on public.batalha_itens to service_role;
grant all on public.batalha_confrontos to service_role;
grant all on public.batalha_votos to service_role;
