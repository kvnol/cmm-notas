-- Vários gêneros por álbum (principais + subgêneros)
-- Mantém coluna genero (primeiro da lista) por compatibilidade.

alter table public.albuns
  add column if not exists generos text[] not null default '{}';

-- Backfill a partir do gênero único antigo
update public.albuns
set generos = array[genero]
where genero is not null
  and genero <> ''
  and (generos is null or cardinality(generos) = 0);

-- Reabre a fila de metadados para expandir 0–1 gênero → lista completa
update public.albuns
set metadata_tentada_em = null
where ativo = true
  and (generos is null or cardinality(generos) <= 1);

create index if not exists albuns_generos_gin_idx on public.albuns using gin (generos);

-- Recria a view (a.* passa a incluir generos)
drop view if exists public.albuns_com_stats;

create view public.albuns_com_stats as
select
  a.*,
  case
    when count(v.id) = 0 then null
    else round(avg(v.nota)::numeric, 1)
  end as media_padrinhos,
  count(v.id)::int as qtd_votos
from public.albuns a
left join public.votos v on v.album_id = a.id
group by a.id;

revoke all on public.albuns_com_stats from anon, authenticated;
grant select on public.albuns_com_stats to service_role;
