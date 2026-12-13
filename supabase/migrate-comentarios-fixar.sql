-- Fixar comentários no mural (álbum, perfil e batalha).

alter table public.comentarios
  add column if not exists fixado_em timestamptz;

create index if not exists comentarios_fixado_em_idx
  on public.comentarios (fixado_em desc nulls last)
  where fixado_em is not null;
