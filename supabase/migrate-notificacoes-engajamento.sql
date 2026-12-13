-- Tipos extras de aviso (batalha, discussão, compatibilidade, ranking)
-- e snapshot de posição para detectar movimento no ranking.

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;

alter table public.notificacoes
  add constraint notificacoes_tipo_check
  check (
    tipo in (
      'comentario_resposta',
      'comentario_curtida',
      'top_nota',
      'voto_menor',
      'perfil_recado',
      'novo_padrinho',
      'novo_album',
      'batalha_nova',
      'batalha_rodada',
      'batalha_resultado',
      'album_discussao',
      'compatibilidade',
      'top5_comum',
      'ranking_movimento'
    )
  );

create table if not exists public.ranking_posicoes (
  recorte text not null,
  album_id uuid not null references public.albuns (id) on delete cascade,
  posicao int not null check (posicao > 0),
  atualizado_em timestamptz not null default now(),
  primary key (recorte, album_id)
);

create index if not exists ranking_posicoes_album_idx
  on public.ranking_posicoes (album_id);

alter table public.ranking_posicoes enable row level security;
revoke all on public.ranking_posicoes from anon, authenticated;
grant all on public.ranking_posicoes to service_role;
