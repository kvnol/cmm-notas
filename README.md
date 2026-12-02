# CMM Notas

Sistema de notas dos **Padrinhos** do podcast [Crazy Metal Mind](https://crazymetalmind.com).  
Catálogo de álbuns com a nota do podcast (planilha), média dos padrinhos e votação (1 voto por álbum, editável).

Stack: **Next.js 14 (App Router) + TypeScript + Tailwind**, **Supabase** (Postgres, só via `SERVICE_ROLE_KEY` no servidor), deploy na **Vercel Hobby** com Cron diário.

## Pré-requisitos

- Node.js 18+
- Conta gratuita no [Supabase](https://supabase.com)
- Conta na [Vercel](https://vercel.com) (opcional para deploy)

## 1. Instalar

```bash
npm install
cp .env.example .env.local
```

## 2. Supabase

1. Crie um projeto no Supabase.
2. Abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e execute.
3. Se o projeto já existia com o schema antigo (lista pré-cadastrada), rode também `supabase/migrate-auth-self-register.sql`.
4. Em **Project Settings → API**, copie:
   - **Project URL** → `SUPABASE_URL`
   - **service_role** (secret) → `SUPABASE_SERVICE_ROLE_KEY`  
     Nunca exponha a `service_role` no client.

## 3. Variáveis de ambiente

| Variável | Descrição |
|----------|-----------|
| `SUPABASE_URL` | URL do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave service role |
| `SESSION_SECRET` | String longa aleatória (JWT do cookie) |
| `ADMIN_SECRET` | Senha do painel `/admin` |
| `CRON_SECRET` | Bearer token do cron Vercel |
| `ACCESS_CODE` | Código do grupo no 1º cadastro (**opcional**) |
| `DROPBOX_XLSX_URL` | Link do XLSX com `dl=1` (opcional; senão usa `data/Notas_CMM.xlsx`) |

```bash
openssl rand -hex 32
```

### ACCESS_CODE

- Se definido, o primeiro acesso exige esse código além do telefone e do nome.
- Para trocar: altere a variável no `.env.local` / Vercel e faça redeploy (cadastros já feitos não são afetados).
- Se **não** estiver definido, o cadastro é livre e o servidor registra um aviso no console.

## 4. Cadastro e login (modal)

Não há lista pré-cadastrada. O padrinho se cadastra no modal **Entrar para votar**:

1. Clica em **Entrar** (header) ou **Dar minha nota** (álbum).
2. Informa o telefone → `POST /api/auth/check`.
   - Já existe e está ativo → sessão criada na hora.
   - Não existe → passo de nome (+ código, se `ACCESS_CODE` estiver setado) → `POST /api/auth/register`.
3. Após autenticar, o voto que estava em andamento é enviado automaticamente.

O nome pode ser editado em **Meu perfil** no header. O telefone não muda.

### Limitação de segurança (consciente)

Não há SMS/OTP. Quem souber o telefone de outro padrinho consegue entrar como ele. Há rate limit por IP (10 / 15 min) em check e register. Use `ACCESS_CODE` para reduzir cadastros aleatórios.

## 5. Primeira sincronização

```bash
npm run sync
# forçar mesmo com hash igual:
npm run sync -- --forcar
```

Também disponível em `/admin` e via cron.

## 6. Desenvolvimento local

```bash
npm run dev
```

- Catálogo: [http://localhost:3000](http://localhost:3000)
- Admin: `/admin` (abas Sync, Capas, Padrinhos)

```bash
npm test
npm run build
```

## 7. Deploy na Vercel

1. Importe o repositório (framework Next.js).
2. Configure as mesmas variáveis (inclua `ACCESS_CODE` se quiser).
3. `vercel.json` agenda o cron diário em `/api/cron/sync` (08:00 UTC).

```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://SEU-DOMINIO/api/cron/sync"
```

## Observações

- **Supabase free** pausa após ~7 dias sem uso; o cron diário ajuda a manter ativo.
- Visitantes veem o catálogo; só padrinhos logados votam.
- Admin → **Padrinhos**: desativar/reativar, editar nome, remover (apaga votos) e exportar CSV.
- Capas sem match: aba Capas no `/admin`.
- Aliases de bandas: `lib/aliases.ts`.

## Scripts

| Comando | Função |
|---------|--------|
| `npm run dev` | Desenvolvimento |
| `npm run build` / `start` | Produção |
| `npm run sync` | Sync da planilha |
| `npm test` | Testes Vitest |
