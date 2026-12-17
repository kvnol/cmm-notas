-- Atribuição de nota vinda da seção "Bem avaliados" (camada 1).
-- Colunas na própria linha de votos — sem tabela nova de comportamento.
--
-- IMPORTANTE: votos anteriores a esta migration ficam com via_reco NULL.
-- NULL = "sem atribuição registrada" (não implica "sem reco").
-- A janela formal de medição da meta (padrinhos distintos via_reco)
-- começa na data em que esta migration + deploy entraram em produção,
-- não em 16/12/2026 (lançamento da UI).

alter table public.votos
  add column if not exists via_reco text null
    check (via_reco is null or via_reco in ('galera', 'random'));

alter table public.votos
  add column if not exists reco_exibido_em timestamptz null;

alter table public.votos
  add column if not exists reco_posicao smallint null
    check (reco_posicao is null or (reco_posicao >= 0 and reco_posicao < 1000));

comment on column public.votos.via_reco is
  'Origem da exibição na seção Bem avaliados (galera|random). Só na 1ª nota; NULL = sem atribuição (inclui votos pré-migration).';
comment on column public.votos.reco_exibido_em is
  'Timestamp da exibição no aparelho (localStorage), validado no servidor (≤14d, não futuro).';
comment on column public.votos.reco_posicao is
  'Posição na lista/pool no momento da exibição (opcional).';

create index if not exists votos_via_reco_idx
  on public.votos (via_reco)
  where via_reco is not null;

-- RLS/grants: herdam a tabela votos (já RLS on; só service_role).
-- APIs públicas selecionam só nota/padrinho_id — nunca expõem estas colunas.
