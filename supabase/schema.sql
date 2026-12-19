-- CMM Notas — schema Supabase (Postgres)
-- Cole este arquivo no SQL Editor do Supabase e execute.

-- Extensões
create extension if not exists "pgcrypto";

-- Álbuns
create table if not exists public.albuns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  episodio int,
  banda text not null,
  album text not null,
  nota_podcast numeric(3, 1) not null,
  capa_url text,
  capa_fonte text check (capa_fonte is null or capa_fonte in ('deezer', 'itunes', 'manual')),
  capa_tentada_em timestamptz,
  -- Metadados Deezer: ano = lançamento mais antigo entre matches (evita remaster)
  ano int check (ano is null or (ano >= 1900 and ano <= 2100)),
  genero text, -- primeiro da lista (compat)
  generos text[] not null default '{}', -- até ~10 (principal + subgêneros)
  deezer_album_id bigint,
  metadata_tentada_em timestamptz,
  ativo boolean not null default true,
  planilha_slug text,
  planilha_episodio int,
  planilha_banda text,
  planilha_album text,
  editado_admin boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists albuns_ativo_idx on public.albuns (ativo);
create index if not exists albuns_banda_idx on public.albuns (banda);
create index if not exists albuns_episodio_idx on public.albuns (episodio);
create index if not exists albuns_ano_idx on public.albuns (ano);
create index if not exists albuns_genero_idx on public.albuns (genero);
create index if not exists albuns_generos_gin_idx on public.albuns using gin (generos);
create index if not exists albuns_banda_lower_idx on public.albuns (lower(banda));
create index if not exists albuns_planilha_slug_idx on public.albuns (planilha_slug);

-- Padrinhos (cadastro pelo próprio usuário no 1º acesso)
create table if not exists public.padrinhos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text not null unique, -- somente dígitos E.164 BR, ex.: 5511999998888
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  ultimo_acesso_em timestamptz,
  -- Heartbeat enquanto navega logado (indicador online)
  presenca_em timestamptz,
  foto_url text,
  redes jsonb not null default '{}'::jsonb,
  top_bandas text[] not null default '{}',
  top_albuns text[] not null default '{}',
  top_musicas text[] not null default '{}',
  nickname text,
  email text,
  senha_hash text,
  totp_secret text,
  totp_pendente text,
  totp_ativo boolean not null default false,
  papel text check (papel is null or papel in ('admin', 'editor')),
  eh_caster boolean not null default false,
  exclusao_solicitada_em timestamptz,
  sessao_jti text
);

create index if not exists padrinhos_eh_caster_idx
  on public.padrinhos (eh_caster)
  where eh_caster = true;

create index if not exists padrinhos_presenca_em_idx
  on public.padrinhos (presenca_em desc)
  where presenca_em is not null;

create unique index if not exists padrinhos_nickname_unique
  on public.padrinhos (lower(nickname))
  where nickname is not null;

create unique index if not exists padrinhos_email_unique
  on public.padrinhos (lower(email))
  where email is not null;

create index if not exists padrinhos_telefone_idx on public.padrinhos (telefone);
create index if not exists padrinhos_ativo_idx on public.padrinhos (ativo);
create index if not exists padrinhos_exclusao_solicitada_em_idx
  on public.padrinhos (exclusao_solicitada_em)
  where exclusao_solicitada_em is not null;

-- Votos (1 por padrinho por álbum)
create table if not exists public.votos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albuns (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  nota numeric(3, 1) not null check (nota >= 0 and nota <= 10),
  -- Atribuição Bem avaliados: só na 1ª nota; NULL = sem marca (inclui pré-migration)
  via_reco text null check (via_reco is null or via_reco in ('galera', 'random')),
  reco_exibido_em timestamptz null,
  reco_posicao smallint null
    check (reco_posicao is null or (reco_posicao >= 0 and reco_posicao < 1000)),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (album_id, padrinho_id)
);

create index if not exists votos_album_idx on public.votos (album_id);
create index if not exists votos_padrinho_idx on public.votos (padrinho_id);
create index if not exists votos_atualizado_em_idx on public.votos (atualizado_em desc);

-- Notas individuais dos casters (separado de votos da galera)
create table if not exists public.album_notas_casters (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albuns (id) on delete cascade,
  padrinho_id uuid references public.padrinhos (id) on delete set null,
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  nota numeric(3, 1) not null check (nota >= 0 and nota <= 10),
  origem text not null default 'manual'
    check (origem in ('manual', 'planilha', 'transcricao')),
  confirmado_por uuid references public.padrinhos (id) on delete set null,
  confirmado_em timestamptz,
  trecho_inicio_seg int check (trecho_inicio_seg is null or trecho_inicio_seg >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists album_notas_casters_album_idx
  on public.album_notas_casters (album_id);

create unique index if not exists album_notas_casters_album_padrinho_uniq
  on public.album_notas_casters (album_id, padrinho_id)
  where padrinho_id is not null;

create unique index if not exists album_notas_casters_album_nome_uniq
  on public.album_notas_casters (album_id, lower(trim(nome)))
  where padrinho_id is null;

-- View com estatísticas dos padrinhos
drop view if exists public.albuns_com_stats;
create view public.albuns_com_stats as
select
  a.*,
  case
    when count(v.id) = 0 then null
    else round(avg(v.nota)::numeric, 1)
  end as media_padrinhos,
  count(v.id)::int as qtd_votos,
  coalesce(
    (
      select count(*)::int
      from public.comentarios c
      where c.album_id = a.id
    ),
    0
  ) as qtd_comentarios
from public.albuns a
left join public.votos v on v.album_id = a.id
group by a.id;

-- Log de sincronização
create table if not exists public.sync_log (
  id uuid primary key default gen_random_uuid(),
  executado_em timestamptz not null default now(),
  origem text not null check (origem in ('cron', 'manual')),
  hash_arquivo text,
  novos int not null default 0,
  atualizados int not null default 0,
  sem_mudanca int not null default 0,
  erros int not null default 0,
  detalhes jsonb not null default '{}'::jsonb
);

create index if not exists sync_log_executado_em_idx on public.sync_log (executado_em desc);

-- Log de ações (audit) — usuários e admin
create table if not exists public.acoes_log (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  categoria text not null check (
    categoria in (
      'auth',
      'perfil',
      'seguranca',
      'voto',
      'comentario',
      'batalha',
      'conta',
      'admin'
    )
  ),
  acao text not null,
  resultado text not null check (resultado in ('sucesso', 'erro')),
  ator_tipo text not null check (
    ator_tipo in ('anon', 'padrinho', 'editor', 'admin', 'dono', 'sistema', 'cron')
  ),
  ator_id uuid,
  ator_nome text,
  alvo_tipo text,
  alvo_id text,
  alvo_rotulo text,
  detalhe text not null,
  erro_resumo text,
  erro_detalhe text,
  meta jsonb not null default '{}'::jsonb
);

create index if not exists acoes_log_criado_em_idx
  on public.acoes_log (criado_em desc);

-- Comentários (threads) — edição só na mesma sessão JWT (sessao_jti)
create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references public.albuns (id) on delete cascade,
  perfil_id uuid references public.padrinhos (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  parent_id uuid references public.comentarios (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 4000),
  sessao_jti text not null,
  client_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  editado boolean not null default false,
  fixado_em timestamptz,
  check (
    (album_id is not null and perfil_id is null)
    or (album_id is null and perfil_id is not null)
  )
);

create index if not exists comentarios_album_idx on public.comentarios (album_id);
create index if not exists comentarios_perfil_idx on public.comentarios (perfil_id);
create index if not exists comentarios_parent_idx on public.comentarios (parent_id);
create index if not exists comentarios_padrinho_idx on public.comentarios (padrinho_id);
create index if not exists comentarios_criado_em_idx on public.comentarios (criado_em desc);
create index if not exists comentarios_fixado_em_idx
  on public.comentarios (fixado_em desc nulls last)
  where fixado_em is not null;

create unique index if not exists comentarios_padrinho_client_id_uniq
  on public.comentarios (padrinho_id, client_id)
  where client_id is not null;

create table if not exists public.comentario_reacoes (
  id uuid primary key default gen_random_uuid(),
  comentario_id uuid not null references public.comentarios (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  valor smallint not null check (valor in (-1, 1)),
  criado_em timestamptz not null default now(),
  unique (comentario_id, padrinho_id)
);

create index if not exists comentario_reacoes_comentario_idx
  on public.comentario_reacoes (comentario_id);

-- Notificações in-app
create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  destinatario_id uuid not null references public.padrinhos (id) on delete cascade,
  ator_id uuid references public.padrinhos (id) on delete set null,
  ator_nome text,
  tipo text not null check (
    tipo in (
      'comentario_resposta',
      'comentario_curtida',
      'top_nota',
      'voto_menor',
      'perfil_recado',
      'novo_padrinho',
      'novo_album',
      'batalha_nova',
      'batalha_rodada',
      'batalha_resultado',
      'album_discussao',
      'compatibilidade',
      'top5_comum',
      'ranking_movimento',
      'batalha_recado',
      'seguindo',
      'novo_seguidor',
      'papel_staff',
      'caster_programa'
    )
  ),
  texto text not null check (char_length(texto) between 1 and 280),
  href text not null,
  recurso_id text not null,
  lida_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (destinatario_id, tipo, ator_id, recurso_id)
);

create index if not exists notificacoes_destinatario_idx
  on public.notificacoes (destinatario_id, criado_em desc);

create unique index if not exists notificacoes_ranking_movimento_uniq
  on public.notificacoes (destinatario_id, recurso_id)
  where tipo = 'ranking_movimento';

create table if not exists public.ranking_posicoes (
  recorte text not null,
  album_id uuid not null references public.albuns (id) on delete cascade,
  posicao int not null check (posicao > 0),
  atualizado_em timestamptz not null default now(),
  primary key (recorte, album_id)
);

create index if not exists ranking_posicoes_album_idx
  on public.ranking_posicoes (album_id);

-- Rate limit de login (chave ip:… ou tel:…)
create table if not exists public.login_rate_limit (
  chave text primary key,
  ip text,
  tentativas int not null default 0,
  janela_inicio timestamptz not null default now()
);

create table if not exists public.schema_migrations (
  id text primary key,
  aplicado_em timestamptz not null default now()
);

create table if not exists public.reco_sem_interesse (
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  album_id uuid not null references public.albuns (id) on delete cascade,
  motivo text null check (
    motivo is null
    or motivo in ('ja_ouvi', 'nao_curto_estilo', 'outro', 'nenhum')
  ),
  criado_em timestamptz not null default now(),
  primary key (padrinho_id, album_id)
);

-- Trigger atualizado_em
create or replace function public.set_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists albuns_atualizado_em on public.albuns;
create trigger albuns_atualizado_em
  before update on public.albuns
  for each row execute function public.set_atualizado_em();

drop trigger if exists padrinhos_atualizado_em on public.padrinhos;

drop trigger if exists votos_atualizado_em on public.votos;
create trigger votos_atualizado_em
  before update on public.votos
  for each row execute function public.set_atualizado_em();

drop trigger if exists comentarios_atualizado_em on public.comentarios;
create trigger comentarios_atualizado_em
  before update on public.comentarios
  for each row execute function public.set_atualizado_em();

-- RLS: ativo em tudo, sem policies públicas (acesso só via service role no servidor)
alter table public.albuns enable row level security;
alter table public.padrinhos enable row level security;
alter table public.votos enable row level security;
alter table public.sync_log enable row level security;
alter table public.acoes_log enable row level security;
alter table public.login_rate_limit enable row level security;
alter table public.comentarios enable row level security;
alter table public.comentario_reacoes enable row level security;
alter table public.notificacoes enable row level security;
alter table public.ranking_posicoes enable row level security;
alter table public.schema_migrations enable row level security;
alter table public.reco_sem_interesse enable row level security;

-- Revoga acesso anônimo/authenticated nas tabelas (service_role bypassa RLS)
revoke all on public.albuns from anon, authenticated;
revoke all on public.padrinhos from anon, authenticated;
revoke all on public.votos from anon, authenticated;
revoke all on public.sync_log from anon, authenticated;
revoke all on public.acoes_log from anon, authenticated;
revoke all on public.login_rate_limit from anon, authenticated;
revoke all on public.albuns_com_stats from anon, authenticated;
revoke all on public.comentarios from anon, authenticated;
revoke all on public.comentario_reacoes from anon, authenticated;
revoke all on public.notificacoes from anon, authenticated;
revoke all on public.ranking_posicoes from anon, authenticated;
revoke all on public.schema_migrations from anon, authenticated;
revoke all on public.reco_sem_interesse from anon, authenticated;

grant all on public.albuns to service_role;
grant all on public.padrinhos to service_role;
grant all on public.votos to service_role;
grant all on public.sync_log to service_role;
grant all on public.acoes_log to service_role;
grant all on public.login_rate_limit to service_role;
grant select on public.albuns_com_stats to service_role;
grant all on public.comentarios to service_role;
grant all on public.comentario_reacoes to service_role;
grant all on public.notificacoes to service_role;
grant all on public.ranking_posicoes to service_role;
grant all on public.schema_migrations to service_role;
grant all on public.reco_sem_interesse to service_role;

create table if not exists public.seguindo (
  seguidor_id uuid not null references public.padrinhos (id) on delete cascade,
  seguido_id uuid not null references public.padrinhos (id) on delete cascade,
  notas boolean not null default true,
  tops boolean not null default true,
  comentarios_album boolean not null default true,
  mural boolean not null default true,
  batalha_voto boolean not null default true,
  batalha_comentario boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);

create index if not exists seguindo_seguido_idx on public.seguindo (seguido_id);

drop trigger if exists seguindo_atualizado_em on public.seguindo;
create trigger seguindo_atualizado_em
  before update on public.seguindo
  for each row execute function public.set_atualizado_em();

alter table public.seguindo enable row level security;
revoke all on public.seguindo from anon, authenticated;
grant all on public.seguindo to service_role;

-- Batalhas: 24 → 12 → 6 → top 3 por votos → 1 campeão (final tripla)

create table if not exists public.batalhas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null check (char_length(titulo) between 3 and 120),
  criador_id uuid references public.padrinhos (id) on delete set null,
  encerramento_em timestamptz not null,
  rodada_atual smallint not null default 1
    check (rodada_atual between 1 and 3),
  status text not null default 'ativa'
    check (status in ('ativa', 'encerrada')),
  rodada_inicio_em timestamptz not null default now(),
  rodada_fim_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists batalhas_status_idx on public.batalhas (status);
create index if not exists batalhas_criado_em_idx on public.batalhas (criado_em desc);
create index if not exists batalhas_criador_idx on public.batalhas (criador_id);

-- No máximo uma batalha ativa
create unique index if not exists batalhas_uma_ativa_idx
  on public.batalhas (status)
  where status = 'ativa';

create table if not exists public.batalha_itens (
  id uuid primary key default gen_random_uuid(),
  batalha_id uuid not null references public.batalhas (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 200),
  imagem_url text,
  ordem int not null check (ordem >= 0),
  unique (batalha_id, ordem)
);

create index if not exists batalha_itens_batalha_idx on public.batalha_itens (batalha_id);

create table if not exists public.batalha_confrontos (
  id uuid primary key default gen_random_uuid(),
  batalha_id uuid not null references public.batalhas (id) on delete cascade,
  rodada smallint not null check (rodada between 1 and 3),
  ordem int not null check (ordem >= 0),
  item_a_id uuid not null references public.batalha_itens (id) on delete restrict,
  item_b_id uuid not null references public.batalha_itens (id) on delete restrict,
  -- Terceiro finalista (só na final)
  item_c_id uuid references public.batalha_itens (id) on delete restrict,
  vencedor_id uuid references public.batalha_itens (id) on delete restrict,
  unique (batalha_id, rodada, ordem),
  check (item_a_id <> item_b_id),
  check (
    item_c_id is null
    or (item_c_id <> item_a_id and item_c_id <> item_b_id)
  )
);

create index if not exists batalha_confrontos_batalha_idx
  on public.batalha_confrontos (batalha_id, rodada);

create table if not exists public.batalha_votos (
  id uuid primary key default gen_random_uuid(),
  confronto_id uuid not null references public.batalha_confrontos (id) on delete cascade,
  padrinho_id uuid not null references public.padrinhos (id) on delete cascade,
  item_id uuid not null references public.batalha_itens (id) on delete cascade,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (confronto_id, padrinho_id)
);

create index if not exists batalha_votos_confronto_idx on public.batalha_votos (confronto_id);
create index if not exists batalha_votos_padrinho_idx on public.batalha_votos (padrinho_id);

drop trigger if exists batalhas_atualizado_em on public.batalhas;
create trigger batalhas_atualizado_em
  before update on public.batalhas
  for each row execute function public.set_atualizado_em();

drop trigger if exists batalha_votos_atualizado_em on public.batalha_votos;
create trigger batalha_votos_atualizado_em
  before update on public.batalha_votos
  for each row execute function public.set_atualizado_em();

alter table public.batalhas enable row level security;
alter table public.batalha_itens enable row level security;
alter table public.batalha_confrontos enable row level security;
alter table public.batalha_votos enable row level security;

revoke all on public.batalhas from anon, authenticated;
revoke all on public.batalha_itens from anon, authenticated;
revoke all on public.batalha_confrontos from anon, authenticated;
revoke all on public.batalha_votos from anon, authenticated;

grant all on public.batalhas to service_role;
grant all on public.batalha_itens to service_role;
grant all on public.batalha_confrontos to service_role;
grant all on public.batalha_votos to service_role;

alter table public.comentarios
  add column if not exists batalha_id uuid references public.batalhas (id) on delete cascade;

alter table public.comentarios drop constraint if exists comentarios_alvo_check;
alter table public.comentarios drop constraint if exists comentarios_check;
alter table public.comentarios
  add constraint comentarios_alvo_check check (
    (
      album_id is not null
      and perfil_id is null
      and batalha_id is null
    )
    or (
      album_id is null
      and perfil_id is not null
      and batalha_id is null
    )
    or (
      album_id is null
      and perfil_id is null
      and batalha_id is not null
    )
  );

create index if not exists comentarios_batalha_idx
  on public.comentarios (batalha_id)
  where batalha_id is not null;

-- Notas que um padrinho dá ao top 5 de outro padrinho
create table if not exists public.top_notas (
  id uuid primary key default gen_random_uuid(),
  alvo_id uuid not null references public.padrinhos (id) on delete cascade,
  autor_id uuid not null references public.padrinhos (id) on delete cascade,
  tipo text not null check (tipo in ('bandas', 'albuns', 'musicas')),
  nota numeric(3, 1) not null check (nota >= 0 and nota <= 10),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (alvo_id, autor_id, tipo),
  check (alvo_id <> autor_id)
);

create index if not exists top_notas_alvo_idx
  on public.top_notas (alvo_id, tipo);

drop trigger if exists top_notas_atualizado_em on public.top_notas;
create trigger top_notas_atualizado_em
  before update on public.top_notas
  for each row execute function public.set_atualizado_em();

alter table public.top_notas enable row level security;
revoke all on public.top_notas from anon, authenticated;
grant all on public.top_notas to service_role;

-- Recuperação de senha por e-mail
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
