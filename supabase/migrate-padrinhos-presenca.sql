-- Presença online (heartbeat enquanto o padrinho navega logado).
alter table public.padrinhos
  add column if not exists presenca_em timestamptz;

create index if not exists padrinhos_presenca_em_idx
  on public.padrinhos (presenca_em desc)
  where presenca_em is not null;
