-- Avisos importantes: virou admin/editor; nota de caster num programa.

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
      'seguindo',
      'novo_seguidor',
      'papel_staff',
      'caster_programa'
    )
  );
