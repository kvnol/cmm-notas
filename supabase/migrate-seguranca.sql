-- Senha de login, e-mail de recuperação e Google Authenticator.

alter table public.padrinhos
  add column if not exists email text;

alter table public.padrinhos
  add column if not exists senha_hash text;

alter table public.padrinhos
  add column if not exists totp_secret text;

alter table public.padrinhos
  add column if not exists totp_pendente text;

alter table public.padrinhos
  add column if not exists totp_ativo boolean not null default false;

create unique index if not exists padrinhos_email_unique
  on public.padrinhos (lower(email))
  where email is not null;

create table if not exists public.senha_recuperacao (
  id uuid primary key default gen_random_uuid(),
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  token_hash text not null unique,
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists senha_recuperacao_padrinho_idx
  on public.senha_recuperacao (padrinho_id);

alter table public.senha_recuperacao enable row level security;
revoke all on public.senha_recuperacao from anon, authenticated;
grant all on public.senha_recuperacao to service_role;
