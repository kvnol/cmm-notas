-- Seguir padrinho + preferências de aviso por ação.

create table if not exists public.seguindo (
  seguidor_id uuid not null references public.padrinhos (id) on delete cascade,
  seguido_id uuid not null references public.padrinhos (id) on delete cascade,
  notas boolean not null default true,
  tops boolean not null default true,
  comentarios_album boolean not null default true,
  mural boolean not null default true,
  batalha_voto boolean not null default true,
  batalha_comentario boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);

create index if not exists seguindo_seguido_idx on public.seguindo (seguido_id);

drop trigger if exists seguindo_atualizado_em on public.seguindo;
create trigger seguindo_atualizado_em
  before update on public.seguindo
  for each row execute function public.set_atualizado_em();

alter table public.seguindo enable row level security;
revoke all on public.seguindo from anon, authenticated;
grant all on public.seguindo to service_role;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'notificacoes'
  ) then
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
          'ranking_movimento',
          'batalha_recado',
          'seguindo'
        )
      );
  end if;
end $$;
