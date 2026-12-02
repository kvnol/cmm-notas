-- Ajuste: 3 rodadas (quartas / semi / final tripla) + coluna item_c.
-- Corrige linhas da migrate antiga (rodada 4) antes de recriar os checks.

alter table public.batalha_confrontos
  add column if not exists item_c_id uuid
    references public.batalha_itens (id) on delete restrict;

-- 1) Normaliza batalhas fora do range 1–3 (causa do ERROR 23514)
update public.batalhas
set rodada_atual = 3
where rodada_atual > 3;

update public.batalhas
set rodada_atual = 1
where rodada_atual < 1;

-- 2) Confrontos da antiga rodada 4 (final): vira rodada 3
--    Se já existir duelo “disputa” na 3, apaga a disputa (não existe mais no fluxo)
delete from public.batalha_confrontos c
where c.rodada = 3
  and c.item_c_id is null
  and exists (
    select 1
    from public.batalha_confrontos f
    where f.batalha_id = c.batalha_id
      and f.rodada = 4
  );

update public.batalha_confrontos
set rodada = 3
where rodada = 4;

-- Qualquer outra rodada > 3
delete from public.batalha_confrontos
where rodada > 3;

-- 3) Recria constraints
alter table public.batalhas
  drop constraint if exists batalhas_rodada_atual_check;

alter table public.batalhas
  add constraint batalhas_rodada_atual_check
  check (rodada_atual between 1 and 3);

alter table public.batalha_confrontos
  drop constraint if exists batalha_confrontos_rodada_check;

alter table public.batalha_confrontos
  add constraint batalha_confrontos_rodada_check
  check (rodada between 1 and 3);

alter table public.batalha_confrontos
  drop constraint if exists batalha_confrontos_item_c_check;

alter table public.batalha_confrontos
  add constraint batalha_confrontos_item_c_check
  check (
    item_c_id is null
    or (item_c_id <> item_a_id and item_c_id <> item_b_id)
  );
