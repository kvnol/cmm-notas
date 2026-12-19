# Padrinhos CMM

Sistema de notas dos **Padrinhos** do podcast [Crazy Metal Mind](https://crazymetalmind.com).  
Catálogo de álbuns com a nota do podcast (planilha), média dos padrinhos e votação (1 voto por álbum, editável).

Stack: **Next.js 15 (App Router) + TypeScript + Tailwind**, **Supabase** (Postgres, só via `SERVICE_ROLE_KEY` no servidor), deploy na **Vercel Hobby** com Cron diário.

---

## Pré-requisitos

- Node.js 18+ (recomendado 20+)
- Conta gratuita no [Supabase](https://supabase.com)
- Conta na [Vercel](https://vercel.com)
- Git (para publicar)

---

## Passo a passo — configuração local

### 1. Clonar e instalar

```bash
cd cmm-notas
npm install
cp .env.example .env.local
```

### 2. Criar o banco no Supabase

1. Acesse [supabase.com](https://supabase.com) → **New project**.
2. Anote a senha do banco (não é a mesma da API).
3. Abra **SQL Editor** → **New query**.
4. Cole o conteúdo inteiro de `supabase/schema.sql` e execute (**Run**).
5. Migrações se o projeto já existia:
   - padrinhos antigos → `supabase/migrate-auth-self-register.sql`
   - comentários → `supabase/migrate-comentarios.sql`
   - ranking (ano/gênero) → `supabase/migrate-ranking-metadata.sql`
   - vários gêneros por álbum → `supabase/migrate-generos-array.sql`
   - batalhas → `supabase/migrate-batalhas.sql`
     (se já rodou a versão antiga: também `supabase/migrate-batalhas-final-tripla.sql`)
   - perfil dos padrinhos → `supabase/migrate-padrinhos-perfil.sql`
   - notas no top de outros padrinhos → `supabase/migrate-top-notas.sql`
   - nickname do perfil → `supabase/migrate-padrinhos-nickname.sql`
   - senha, e-mail e Google Authenticator → `supabase/migrate-seguranca.sql`
   - edição de álbuns no admin → `supabase/migrate-albuns-edicao.sql`
   - papéis admin/editor → `supabase/migrate-padrinhos-papel.sql`
     (se ainda tiver só o boolean antigo: rode antes `supabase/migrate-padrinhos-admin.sql`)
   - contagem de comentários na listagem → `supabase/migrate-albuns-qtd-comentarios.sql`
   - exclusão de conta (7 dias) → `supabase/migrate-excluir-conta.sql`
   - log de ações no admin → `supabase/migrate-acoes-log.sql`
   - notificações in-app → `supabase/migrate-notificacoes.sql`
     (se a tabela já existir: `supabase/migrate-notificacoes-voto-menor.sql`)
   - mural no perfil → `supabase/migrate-comentarios-perfil.sql`
   - aviso de novo padrinho → `supabase/migrate-notificacoes-novo-padrinho.sql`
   - aviso de novo álbum → `supabase/migrate-notificacoes-novo-album.sql`
   - avisos de batalha, discussão, compatibilidade e ranking → `supabase/migrate-notificacoes-engajamento.sql`
   - mural nas batalhas → `supabase/migrate-comentarios-batalha.sql`
   - seguir padrinhos → `supabase/migrate-seguir.sql`
   - atribuição reco na nota → `supabase/migrate-votos-via-reco.sql`
   - ranking notificação única → `supabase/migrate-notificacoes-ranking-unico.sql`
   - notas dos casters → `supabase/migrate-album-notas-casters.sql`
     (se a tabela já existia sem permissão: `supabase/fix-album-notas-casters-grants.sql`)
   - aviso de novo seguidor → `supabase/migrate-notificacoes-novo-seguidor.sql`
   - fixar comentários no mural → `supabase/migrate-comentarios-fixar.sql`
   - presença online → `supabase/migrate-padrinhos-presenca.sql`
   - avisos de papel e caster → `supabase/migrate-notificacoes-papel-caster.sql`
   - segurança/operação (`1.25.79`) → `supabase/migrate-seguranca-operacao.sql`
6. Em **Project Settings → API**, copie:
   - **Project URL** → vai em `SUPABASE_URL`
   - **service_role** (`secret`) → vai em `SUPABASE_SERVICE_ROLE_KEY`  
     Nunca use a `service_role` no browser nem em repositório público.

### 3. Preencher o `.env.local`

Edite `.env.local`:

```bash
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...          # service_role
SESSION_SECRET=                           # openssl rand -hex 32
ADMIN_SECRET=                             # senha do /admin
CRON_SECRET=                              # openssl rand -hex 32 (mesmo valor na Vercel)
ACCESS_CODE=                              # opcional: código do grupo só no cadastro de conta nova
DROPBOX_XLSX_URL=https://www.dropbox.com/scl/fi/...?dl=1
RESEND_API_KEY=                           # opcional: envio do e-mail de recuperação
EMAIL_FROM=Padrinhos CMM <noreply@seudominio.com>  # remetente dos e-mails de recuperação
SMTP_HOST=                                # alternativa ao Resend
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXX  # Google Analytics 4 (opcional)
DISCOGS_TOKEN=                            # opcional: gêneros/estilos no enrich e admin
```

Gerar segredos:

```bash
openssl rand -hex 32
```

| Variável | Obrigatória? | Uso |
|----------|--------------|-----|
| `SUPABASE_URL` | Sim | API do Postgres |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Acesso servidor (bypassa RLS) |
| `SESSION_SECRET` | Sim | Assina o cookie JWT (mín. 16 chars) |
| `ADMIN_SECRET` | Sim | Protege `/admin` e rotas admin |
| `CRON_SECRET` | Sim em produção | Header `Authorization: Bearer …` do cron |
| `ACCESS_CODE` | Não | Exigido só ao **criar conta**; site e login de quem já existe seguem livres |
| `DROPBOX_XLSX_URL` | Não | Se vazio, usa `data/Notas_CMM.xlsx` local |
| `RESEND_API_KEY` | Não | Envia o e-mail de recuperação de senha |
| `EMAIL_FROM` | Não | Remetente no formato `email@dominio.com` ou `Nome <email@dominio.com>` |
| `SMTP_HOST` | Não | SMTP usado se `RESEND_API_KEY` não estiver definido |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Não | ID de métrica GA4 (`G-…`). Sem ele, o analytics não carrega |
| `PODCAST_RSS_URL` | Não | Feed RSS do CMM (Anchor). Padrão: feed oficial do show |
| `DISCOGS_TOKEN` | Não | Token pessoal Discogs para enriquecer gêneros (`style`/`genre`) no sync e no admin |

**Sobre `ACCESS_CODE`**

- O site continua público para navegar (catálogo, ranking, etc.).
- Definido → o modal pede o código **apenas** ao criar conta nova.
- Vazio/ausente → cadastro livre; o servidor avisa no console.
- Quem já tem conta entra normalmente (telefone / senha / 2FA), sem o código.
- Trocar o valor não afeta quem já se cadastrou; só novos padrinhos.

**Sobre a planilha Dropbox**

- Use o link compartilhado com `dl=1` (download direto).
- Se a URL devolver HTML em vez do XLSX, o sync falha com erro claro.

### 4. Primeira sincronização dos álbuns

Com o `.env.local` preenchido:

```bash
npm run sync
```

Isso baixa a planilha (ou lê o arquivo local), insere só os álbuns novos e busca capas (até ~40 por execução). Álbuns já cadastrados não são alterados. Rode de novo se ainda faltarem capas:

```bash
npm run sync -- --forcar
```

Ou use o botão **Sincronizar planilha agora** em `/admin` depois de subir o app.

### 5. Subir localmente e validar

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

Checklist rápido:

1. Catálogo lista álbuns com notas do podcast.
2. Clique em um álbum → **Dar minha nota** → modal de telefone.
3. Primeiro acesso: nome (+ `ACCESS_CODE` se configurado) → conta criada e voto salvo.
4. Header → **Perfil** (foto, redes, tops) / nome → **Sair**.
5. `/admin` com `ADMIN_SECRET` → abas Sync, Álbuns e Padrinhos. Staff logado confirma senha + autenticador.
6. Depois do deploy: `curl` em `/api/health` com `Authorization: Bearer $CRON_SECRET`.

Testes e build:

```bash
npm test
npm run build
```

### 6. Como funciona o login (resumo)

Não há lista pré-cadastrada. O padrinho se cadastra no modal **Entrar para votar**:

1. **Entrar** (header) ou **Dar minha nota**.
2. Telefone → `POST /api/auth/check`.
   - Já existe, está ativo e **não** tem senha nem papel de staff → entra na hora.
   - Não existe → nome (+ código) → `POST /api/auth/register`.
3. Se a conta já tiver senha, o login pede a senha e, se o Google Authenticator estiver ativo, o código de 6 dígitos.
4. Conta com papel `admin` ou `editor` **sempre** pede senha. Sem senha cadastrada, o login recusa.
5. Se havia um voto pendente, ele é enviado após o login.
6. Enquanto senha ou autenticador estiverem pendentes, o site mostra um aviso no topo para concluir a segurança.
7. A senha só é cadastrada junto com um e-mail, usado em **Esqueci a senha**.

**Limitação consciente:** sem SMS/OTP. Enquanto a conta comum não tiver senha, quem souber o telefone entra como ela. Depois da senha, o login exige a senha. Rate limit por IP **e** telefone (10 tentativas / 15 min), persistido no banco. Use `ACCESS_CODE` para frear cadastros aleatórios.

Staff no `/admin` confirma de novo senha + autenticador (cookie `cmm_admin_stepup`, 8 h). A senha `ADMIN_SECRET` continua valendo para o dono.

---

## Passo a passo — publicação na Vercel

### 1. Repositório no Git

```bash
git init   # se ainda não for um repo
git add .
git commit -m "Initial CMM Notas"
```

Publique no GitHub/GitLab/Bitbucket (ou conecte a pasta local pela CLI da Vercel).

### 2. Criar o projeto na Vercel

1. [vercel.com/new](https://vercel.com/new) → importe o repositório.
2. Framework: **Next.js** (detectado automaticamente).
3. **Root Directory**: `.` (raiz do projeto).
4. **Ainda não faça o deploy** — configure as variáveis primeiro (passo seguinte).  
   Se preferir, pode deployar e editar as envs depois; o app sobe vazio até o Supabase/sync.

### 3. Variáveis de ambiente na Vercel

Em **Project → Settings → Environment Variables**, cadastre as mesmas do `.env.local`:

| Nome | Production | Preview | Development |
|------|------------|---------|-------------|
| `SUPABASE_URL` | ✓ | ✓ | opcional |
| `SUPABASE_SERVICE_ROLE_KEY` | ✓ | ✓ | opcional |
| `SESSION_SECRET` | ✓ | ✓ | opcional |
| `ADMIN_SECRET` | ✓ | ✓ | opcional |
| `CRON_SECRET` | ✓ | ✓ | opcional |
| `ACCESS_CODE` | ✓ (se usar) | ✓ | opcional |
| `DROPBOX_XLSX_URL` | ✓ | ✓ | opcional |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | ✓ | ✓ (se quiser) | opcional |
| `PODCAST_RSS_URL` | ✓ | ✓ | opcional (já tem default do Anchor) |

Use **os mesmos** `SESSION_SECRET`, `ADMIN_SECRET` e `CRON_SECRET` estáveis em Production (trocar `SESSION_SECRET` desloga todo mundo).

**Google Analytics 4**

1. Em [analytics.google.com](https://analytics.google.com) crie uma propriedade GA4 e copie o **Measurement ID** (`G-…`).
2. Na Vercel: `NEXT_PUBLIC_GA_MEASUREMENT_ID` = esse ID (Production; Preview se quiser).
3. Redeploy (variáveis `NEXT_PUBLIC_*` entram no build).
4. Funis sugeridos em **Explorar → Funil**:
   - Engajamento: `page_view` → `select_content` → `login_start` → `login` → `vote`
   - Comentário: `select_content` → `login` → `comment`
   - App: `a2hs` (`view` → `click`/`menu` → `install`)
5. Eventos principais: `login` / `sign_up` / `login_fail`, `search`, `catalog_filter`, `select_content`, `vote`, `comment`, `battle_vote`, `top_nota`, `modo_random`, `nav_click`, `a2hs`, `offline_queued` / `offline_synced`.

### 4. Deploy

- Pelo dashboard: **Deploy** / push na branch conectada.
- Ou pela CLI:

```bash
npx vercel login
npx vercel          # preview
npx vercel --prod   # produção
```

Anote a URL (`https://seu-projeto.vercel.app`).

### 5. Cron diário

O arquivo `vercel.json` já agenda:

```json
{ "path": "/api/cron/sync", "schedule": "0 8 * * *" },
{ "path": "/api/cron/excluir-contas", "schedule": "30 8 * * *" }
```

(08:00 UTC ≈ 05:00 em Brasília no horário padrão. O segundo job apaga contas cuja exclusão passou dos 7 dias.)

Na Vercel (Hobby), o cron chama a rota com:

```http
Authorization: Bearer <CRON_SECRET>
```

Confirme em **Project → Settings → Cron Jobs** (ou na documentação atual) que o job aparece após o deploy.

Teste manual:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  "https://SEU-DOMINIO.vercel.app/api/cron/sync"

# forçar mesmo com hash igual:
curl -H "Authorization: Bearer $CRON_SECRET" \
  "https://SEU-DOMINIO.vercel.app/api/cron/sync?forcar=1"
```

O cron mantém álbuns/capas atualizados e ajuda a evitar a pausa do **Supabase free** (~7 dias sem uso).

### 6. Pós-deploy

1. Abra a URL de produção e confira o catálogo.
2. Se estiver vazio: `/admin` → sincronizar (ou o `curl` do cron com `?forcar=1`).
3. Cadastre-se como padrinho no modal e vote em um álbum.
4. Em `/admin` → **Padrinhos**: ver cadastro, desativar/reativar, editar nome, exportar CSV.
5. Álbuns: aba **Álbuns** para cadastrar e editar qualquer campo. A busca no Deezer preenche a maior parte dos dados. Capas faltando também podem receber URL ali, ou rode o sync de novo.

### 7. Domínio customizado (opcional)

**Project → Settings → Domains** → adicione o domínio e siga o DNS indicado pela Vercel.

Cookies de sessão usam `Secure` em produção (`SameSite=Lax`), então o site precisa de HTTPS (padrão na Vercel).

---

## Admin

URL: `/admin` · senha = `ADMIN_SECRET` (dono)

Dois papéis de padrinho (além da senha `ADMIN_SECRET`):

| Papel | Acesso |
|-------|--------|
| `editor` | Edita álbuns; edita e avança batalhas. Precisa estar logado, com senha e autenticador; no painel confirma senha + código. |
| `admin` | Cadastra/edita álbuns, sync da planilha, gerencia padrinhos e cria/edita/avança/exclui batalhas. Mesmo passo de senha + autenticador. |

| Aba | Função |
|-----|--------|
| Sincronização | Sync manual / forçar; status do último `sync_log` (admin/dono) |
| Álbuns | Edição para editor e admin; cadastro só para admin/dono |
| Padrinhos | Lista, desativar/reativar, editar nome, remover, exportar CSV, definir papel admin/editor |
| Batalhas | Editar/avançar para editor e admin; excluir só admin/dono |

Quem for admin ou editor mostra a tag do papel no perfil público, ao lado do nome.

---

## Observações úteis

- Visitantes veem tudo; só padrinhos logados votam.
- O tema do site segue o do aparelho no primeiro acesso; na Conta dá para escolher claro, escuro ou seguir o aparelho.
- Compatibilidade entre padrinhos: algoritmo inspirado no Tasteometer.
- 1 voto por padrinho por álbum (upsert; pode atualizar/remover).
- Na home, o título do catálogo acompanha banda, gênero e ano; esses filtros são listas com o que já está cadastrado.
- O ranking fica em cache no servidor e no navegador; o cache some quando entra uma nota nova. Filtros de ano, gênero e fonte ficam salvos no aparelho.
- Capas: Deezer → iTunes → manual no admin. Aliases em `lib/aliases.ts`.
- A sincronização da planilha só adiciona álbuns novos. Dados já existentes, inclusive edições feitas no admin, permanecem como estão.
- Comentários na página do álbum: threads, **negrito** / *itálico* / links, like/dislike, ordenação. Edição só na **mesma sessão** que criou o comentário (após logout, não edita mais).
- Plano gratuito Supabase pausa por inatividade; o cron diário ajuda a manter vivo. Backup: `docs/BACKUP.md`.
- GA4 só carrega depois do consentimento no banner de cookies.

---

## Scripts

| Comando | Função |
|---------|--------|
| `npm run dev` | Desenvolvimento local |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run sync` | Sync da planilha (CLI) |
| `npm test` | Testes Vitest |
