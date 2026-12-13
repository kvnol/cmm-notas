-- Aviso para todos quando um padrinho novo se cadastra.
-- Rode depois de migrate-notificacoes.sql (e das migrações de tipo seguintes).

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