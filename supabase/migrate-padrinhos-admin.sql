-- Padrinhos marcados como admin pelo administrador principal.
-- Eles editam álbuns e editam ou excluem batalhas.
-- Só o acesso com a senha admin altera este campo.

alter table public.padrinhos
  add column if not exists admin boolean not null default false;

notify pgrst, 'reload schema';
