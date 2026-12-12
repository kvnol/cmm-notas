-- Dois níveis de acesso para padrinhos: admin e editor.
-- editor: edita álbuns e edita/avança batalhas.
-- admin: cria/edita álbuns, sync da planilha, gerencia padrinhos e batalhas.
-- Quem já era admin (boolean) vira editor (o nível limitado anterior).

alter table public.padrinhos
  add column if not exists papel text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'padrinhos_papel_check'
  ) then
    alter table public.padrinhos
      add constraint padrinhos_papel_check
      check (papel is null or papel in ('admin', 'editor'));
  end if;
end $$;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'padrinhos'
      and column_name = 'admin'
  ) then
    update public.padrinhos
    set papel = 'editor'
    where admin is true
      and papel is null;

    alter table public.padrinhos
      drop column admin;
  end if;
end $$;

notify pgrst, 'reload schema';
