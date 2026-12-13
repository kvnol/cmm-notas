-- Amplia tipos de notificação: nota menor que a sua em um álbum.
-- Rode depois de migrate-notificacoes.sql.

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;

alter table public.notificacoes
  add constraint notificacoes_tipo_check
  check (
    tipo in (
      'comentario_resposta',
      'comentario_curtida',
      'top_nota',
      'voto_menor'
    )
  );