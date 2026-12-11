-- Identidade original da planilha e marca de edição no admin.
-- A sincronização usa esses campos para só inserir álbuns novos.

alter table public.albuns
  add column if not exists planilha_slug text;

alter table public.albuns
  add column if not exists planilha_episodio int;

alter table public.albuns
  add column if not exists planilha_banda text;

alter table public.albuns
  add column if not exists planilha_album text;

alter table public.albuns
  add column if not exists editado_admin boolean not null default false;

update public.albuns
set
  planilha_slug = coalesce(planilha_slug, slug),
  planilha_episodio = coalesce(planilha_episodio, episodio),
  planilha_banda = coalesce(planilha_banda, banda),
  planilha_album = coalesce(planilha_album, album)
where planilha_slug is null
   or planilha_banda is null
   or planilha_album is null;

create index if not exists albuns_planilha_slug_idx
  on public.albuns (planilha_slug);
