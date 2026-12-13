-- Mural de recados nas batalhas.

alter table public.comentarios
  add column if not exists batalha_id uuid references public.batalhas (id) on delete cascade;

alter table public.comentarios drop constraint if exists comentarios_alvo_check;
alter table public.comentarios
  add constraint comentarios_alvo_check check (
    (
      album_id is not null
      and perfil_id is null
      and batalha_id is null
    )
    or (
      album_id is null
      and perfil_id is not null
      and batalha_id is null
    )
    or (
      album_id is null
      and perfil_id is null
      and batalha_id is not null
    )
  );

create index if not exists comentarios_batalha_idx
  on public.comentarios (batalha_id)
  where batalha_id is not null;

-- Tipo de aviso: recado no mural da batalha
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
          'batalha_recado'
        )
      );
  end if;
end $$;
