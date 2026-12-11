-- Remove as conexões de Last.fm, Spotify e Deezer e o cache de "ouvindo agora".
-- Seguro se as tabelas nunca foram criadas.

drop table if exists public.musica_ouvindo;
drop table if exists public.musica_conexoes;
