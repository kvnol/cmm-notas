-- Notificações in-app (resposta/curtida de comentário, nota em top).

create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  destinatario_id uuid not null references public.padrinhos (id) on delete cascade,
  ator_id uuid references public.padrinhos (id) on delete set null,
  ator_nome text,
  tipo text not null check (
    tipo in (
      'comentario_resposta',
      'comentario_curtida',
      'top_nota',
      'voto_menor',
      'perfil_recado',
      'novo_padrinho',
      'novo_album'
    )
  ),
  texto text not null check (char_length(texto) between 1 and 280),
  href text not null,
  recurso_id text not null,
  lida_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (destinatario_id, tipo, ator_id, recurso_id)
);

create index if not exists notificacoes_destinatario_idx
  on public.notificacoes (destinatario_id, criado_em desc);

create index if not exists notificacoes_nao_lidas_idx
  on public.notificacoes (destinatario_id)
  where lida_em is null;

alter table public.notificacoes enable row level security;
revoke all on public.notificacoes from anon, authenticated;
grant all on public.notificacoes to service_role;