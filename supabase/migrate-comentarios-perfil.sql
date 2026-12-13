-- Mural de recados no perfil público.

alter table public.comentarios
  alter column album_id drop not null;

alter table public.comentarios
  add column if not exists perfil_id uuid references public.padrinhos (id) on delete cascade;

alter table public.comentarios drop constraint if exists comentarios_alvo_check;
alter table public.comentarios
  add constraint comentarios_alvo_check check (
    (album_id is not null and perfil_id is null)
    or (album_id is null and perfil_id is not null)
  );

create index if not exists comentarios_perfil_idx
  on public.comentarios (perfil_id)
  where perfil_id is not null;

-- Tipo de aviso: recado no mural (se a tabela de notificações existir)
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
          'novo_album'
        )
      );
  end if;
end $$;