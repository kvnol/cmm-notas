-- Ranking: no máximo 1 notificação por destinatário + recorte (substituível).
-- Remove duplicatas antigas (mantém a mais recente) e cria índice único parcial.

delete from public.notificacoes a
using public.notificacoes b
where a.tipo = 'ranking_movimento'
  and b.tipo = 'ranking_movimento'
  and a.destinatario_id = b.destinatario_id
  and a.recurso_id = b.recurso_id
  and (
    a.criado_em < b.criado_em
    or (a.criado_em = b.criado_em and a.id::text < b.id::text)
  );

create unique index if not exists notificacoes_ranking_movimento_uniq
  on public.notificacoes (destinatario_id, recurso_id)
  where tipo = 'ranking_movimento';
