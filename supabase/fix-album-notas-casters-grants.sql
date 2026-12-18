-- Corrige permission denied na API (service_role) após criar album_notas_casters.
grant select, insert, update, delete on table public.album_notas_casters to anon, authenticated, service_role;
notify pgrst, 'reload schema';
