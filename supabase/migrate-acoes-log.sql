-- Log de ações (audit) — usuários e admin. Acesso só via service_role no servidor.

create table if not exists public.acoes_log (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  categoria text not null check (
    categoria in (
      'auth',
      'perfil',
      'seguranca',
      'voto',
      'comentario',
      'batalha',
      'conta',
      'admin'
    )
  ),
  acao text not null,
  resultado text not null check (resultado in ('sucesso', 'erro')),
  ator_tipo text not null check (
    ator_tipo in ('anon', 'padrinho', 'editor', 'admin', 'dono', 'sistema', 'cron')
  ),
  ator_id uuid,
  ator_nome text,
  alvo_tipo text,
  alvo_id text,
  alvo_rotulo text,
  detalhe text not null,
  erro_resumo text,
  erro_detalhe text,
  meta jsonb not null default '{}'::jsonb
);

create index if not exists acoes_log_criado_em_idx
  on public.acoes_log (criado_em desc);

create index if not exists acoes_log_categoria_idx
  on public.acoes_log (categoria, criado_em desc);

create index if not exists acoes_log_resultado_idx
  on public.acoes_log (resultado, criado_em desc);

alter table public.acoes_log enable row level security;
revoke all on public.acoes_log from anon, authenticated;
grant all on public.acoes_log to service_role;