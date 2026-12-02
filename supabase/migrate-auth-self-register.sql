-- Migração: cadastro pelo próprio padrinho (rode se já aplicou o schema antigo)
alter table public.padrinhos
  add column if not exists ultimo_acesso_em timestamptz;

alter table public.padrinhos
  drop column if exists atualizado_em;

drop trigger if exists padrinhos_atualizado_em on public.padrinhos;

create index if not exists padrinhos_ativo_idx on public.padrinhos (ativo);
