-- Aviso para todos quando um álbum novo entra no catálogo (admin ou sync).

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