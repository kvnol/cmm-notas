-- Nickname público do perfil. Único entre padrinhos, sem diferenciar maiúsculas.

alter table public.padrinhos
  add column if not exists nickname text;

create unique index if not exists padrinhos_nickname_unique
  on public.padrinhos (lower(nickname))
  where nickname is not null;
