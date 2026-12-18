-- Notas individuais dos casters por álbum + flag eh_caster no padrinho.
-- A média do podcast (albuns.nota_podcast) pode ser recalculada a partir desta tabela.
--
-- Depois de rodar: se a API ainda disser que a tabela não existe, force o
-- refresh do PostgREST (schema cache):
--   notify pgrst, 'reload schema';

alter table public.padrinhos
  add column if not exists eh_caster boolean not null default false;

create index if not exists padrinhos_eh_caster_idx
  on public.padrinhos (eh_caster)
  where eh_caster = true;

create table if not exists public.album_notas_casters (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albuns (id) on delete cascade,
  padrinho_id uuid references public.padrinhos (id) on delete set null,
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  nota numeric(3, 1) not null check (nota >= 0 and nota <= 10),
  origem text not null default 'manual'
    check (origem in ('manual', 'planilha', 'transcricao')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists album_notas_casters_album_idx
  on public.album_notas_casters (album_id);

create unique index if not exists album_notas_casters_album_padrinho_uniq
  on public.album_notas_casters (album_id, padrinho_id)
  where padrinho_id is not null;

create unique index if not exists album_notas_casters_album_nome_uniq
  on public.album_notas_casters (album_id, lower(trim(nome)))
  where padrinho_id is null;

-- API (PostgREST / service_role). Sem isso: permission denied mascarado de “tabela ausente”.
grant select, insert, update, delete on table public.album_notas_casters to anon, authenticated, service_role;

-- Expõe a tabela nova na API REST (schema cache).
notify pgrst, 'reload schema';
