-- Segurança / operação (1.25.79)
-- Rate limit persistente, sessão invalidável, health de schema,
-- idempotência de comentário, fila de revisão das notas de casters.

create table if not exists public.login_rate_limit (
  ip text,
  tentativas int not null default 0,
  janela_inicio timestamptz not null default now()
);

alter table public.login_rate_limit
  add column if not exists chave text;

-- Preenche chave enquanto ip ainda é a PK (e portanto NOT NULL).
update public.login_rate_limit
set chave = 'ip:' || coalesce(ip, 'unknown')
where chave is null;

-- ip só pode perder o NOT NULL depois de sair da primary key (erro 42P16).
do $$
declare
  pk_cols text;
begin
  select string_agg(a.attname, ',' order by x.n)
    into pk_cols
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  join unnest(c.conkey) with ordinality as x(attnum, n) on true
  join pg_attribute a on a.attrelid = t.oid and a.attnum = x.attnum
  where n.nspname = 'public'
    and t.relname = 'login_rate_limit'
    and c.contype = 'p';

  if pk_cols is distinct from 'chave' then
    if pk_cols is not null then
      execute 'alter table public.login_rate_limit drop constraint '
        || quote_ident(
          (select c.conname
           from pg_constraint c
           join pg_class t on t.oid = c.conrelid
           join pg_namespace n on n.oid = t.relnamespace
           where n.nspname = 'public'
             and t.relname = 'login_rate_limit'
             and c.contype = 'p'
           limit 1)
        );
    end if;

    alter table public.login_rate_limit
      alter column ip drop not null;
    alter table public.login_rate_limit
      alter column chave set not null;

    if not exists (
      select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
        and t.relname = 'login_rate_limit'
        and c.contype = 'p'
    ) then
      alter table public.login_rate_limit
        add constraint login_rate_limit_pkey primary key (chave);
    end if;
  else
    alter table public.login_rate_limit
      alter column ip drop not null;
  end if;
end $$;

alter table public.login_rate_limit enable row level security;
revoke all on public.login_rate_limit from anon, authenticated;
grant all on public.login_rate_limit to service_role;

-- Sessão atual (logout invalida o JWT)
alter table public.padrinhos
  add column if not exists sessao_jti text;

-- Idempotência de comentário novo
alter table public.comentarios
  add column if not exists client_id text;

create unique index if not exists comentarios_padrinho_client_id_uniq
  on public.comentarios (padrinho_id, client_id)
  where client_id is not null;

-- Casters: proposta de transcrição até confirmar
alter table public.album_notas_casters
  add column if not exists confirmado_por uuid references public.padrinhos (id) on delete set null;
alter table public.album_notas_casters
  add column if not exists confirmado_em timestamptz;
alter table public.album_notas_casters
  add column if not exists trecho_inicio_seg int
    check (trecho_inicio_seg is null or trecho_inicio_seg >= 0);

update public.album_notas_casters
set confirmado_em = coalesce(confirmado_em, criado_em)
where confirmado_em is null
  and origem in ('manual', 'planilha');

-- Controle de migrations aplicadas
create table if not exists public.schema_migrations (
  id text primary key,
  aplicado_em timestamptz not null default now()
);

alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;
grant all on public.schema_migrations to service_role;

insert into public.schema_migrations (id)
values ('migrate-seguranca-operacao.sql')
on conflict (id) do nothing;

notify pgrst, 'reload schema';
