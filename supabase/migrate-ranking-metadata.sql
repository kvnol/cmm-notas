-- Metadados para ranking (ano/gênero via Deezer)
-- ano = lançamento mais antigo entre matches válidos (evita remaster/reissue)

alter table public.albuns
  add column if not exists ano int check (ano is null or (ano >= 1900 and ano <= 2100));

alter table public.albuns
  add column if not exists genero text;

alter table public.albuns
  add column if not exists deezer_album_id bigint;

alter table public.albuns
  add column if not exists metadata_tentada_em timestamptz;

create index if not exists albuns_ano_idx on public.albuns (ano);
create index if not exists albuns_genero_idx on public.albuns (genero);
create index if not exists albuns_banda_lower_idx on public.albuns (lower(banda));

-- DROP + CREATE: CREATE OR REPLACE não permite reordenar colunas quando a.*
-- ganha campos novos (ano/genero) e media_padrinhos “anda” de posição.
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
