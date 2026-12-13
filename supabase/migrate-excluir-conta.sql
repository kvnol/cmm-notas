-- Exclusão de conta com grace period de 7 dias

alter table public.padrinhos
  add column if not exists exclusao_solicitada_em timestamptz;

create index if not exists padrinhos_exclusao_solicitada_em_idx
  on public.padrinhos (exclusao_solicitada_em)
  where exclusao_solicitada_em is not null;

-- Batalhas podem sobreviver sem o criador (purge da conta)
alter table public.batalhas
  alter column criador_id drop not null;

alter table public.batalhas
  drop constraint if exists batalhas_criador_id_fkey;

alter table public.batalhas
  add constraint batalhas_criador_id_fkey
  foreign key (criador_id)
  references public.padrinhos (id)
  on delete set null;
