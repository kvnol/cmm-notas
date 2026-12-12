-- Compat: em bancos novos use migrate-padrinhos-papel.sql.
-- Mantido para quem ainda não rodou a migração de papel.

alter table public.padrinhos
  add column if not exists admin boolean not null default false;

notify pgrst, 'reload schema';
