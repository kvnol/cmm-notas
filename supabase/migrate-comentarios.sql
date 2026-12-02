-- Comentários com threads, reações e edição amarrada à sessão JWT (jti)

create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albuns (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  parent_id uuid references public.comentarios (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 4000),
  sessao_jti text not null, -- JWT jti da sessão que criou; só essa sessão edita
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  editado boolean not null default false
);

create index if not exists comentarios_album_idx on public.comentarios (album_id);
create index if not exists comentarios_parent_idx on public.comentarios (parent_id);
create index if not exists comentarios_padrinho_idx on public.comentarios (padrinho_id);
create index if not exists comentarios_criado_em_idx on public.comentarios (criado_em desc);

-- Like (+1) / dislike (-1), um por padrinho por comentário
create table if not exists public.comentario_reacoes (
  id uuid primary key default gen_random_uuid(),
  comentario_id uuid not null references public.comentarios (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  valor smallint not null check (valor in (-1, 1)),
  criado_em timestamptz not null default now(),
  unique (comentario_id, padrinho_id)
);

create index if not exists comentario_reacoes_comentario_idx
  on public.comentario_reacoes (comentario_id);

drop trigger if exists comentarios_atualizado_em on public.comentarios;
create trigger comentarios_atualizado_em
  before update on public.comentarios
  for each row execute function public.set_atualizado_em();

alter table public.comentarios enable row level security;
alter table public.comentario_reacoes enable row level security;

revoke all on public.comentarios from anon, authenticated;
revoke all on public.comentario_reacoes from anon, authenticated;

grant all on public.comentarios to service_role;
grant all on public.comentario_reacoes to service_role;
