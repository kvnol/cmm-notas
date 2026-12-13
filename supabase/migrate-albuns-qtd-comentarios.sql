-- Contagem de comentários na listagem (ordenação + badge no card)

drop view if exists public.albuns_com_stats;

create view public.albuns_com_stats as
select
  a.*,
  case
    when count(v.id) = 0 then null
    else round(avg(v.nota)::numeric, 1)
  end as media_padrinhos,
  count(v.id)::int as qtd_votos,
  coalesce(
    (
      select count(*)::int
      from public.comentarios c
      where c.album_id = a.id
    ),
    0
  ) as qtd_comentarios
from public.albuns a
left join public.votos v on v.album_id = a.id
group by a.id;

revoke all on public.albuns_com_stats from anon, authenticated;
grant select on public.albuns_com_stats to service_role;
