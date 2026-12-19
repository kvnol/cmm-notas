# Backup do banco

O plano free do Supabase não oferece restauração pontual. Os votos, comentários e contas ficam só nesse Postgres. Um dump semanal para fora do projeto vale mais do que qualquer funcionalidade nova.

Há três lugares diferentes. Não misture:

| Onde | Para quê |
|------|----------|
| **Navegador** (supabase.com, github.com, vercel.com) | Pegar a connection string, criar secrets, conferir o SQL Editor |
| **Terminal no Mac** (app Terminal ou o terminal do Cursor) | Rodar `pg_dump`, `pg_restore` e o `curl` do health |
| **GitHub Actions** | Automatizar o dump semanal (recomendado) |

O SQL Editor do Supabase **não** gera backup. O cron da Vercel **não** consegue rodar `pg_dump` (função serverless, sem disco).

---

## 1. Pegar a connection string (navegador)

1. Abra [supabase.com](https://supabase.com) → o projeto do Padrinhos CMM.
2. **Project Settings → Database**.
3. Em **Connection string**, escolha **URI**.
4. No Mac, use o **Session pooler** (porta `5432`). A connection **Direct** (`db.<ref>.supabase.co`) neste projeto só tem IPv6; se a rede não tiver rota IPv6, o `pg_dump` falha com `could not translate host name`. Evite o pooler em modo **Transaction** (porta `6543`): o dump costuma falhar.
5. Copie a URI e troque `[YOUR-PASSWORD]` pela senha do **banco** (a que você definiu ao criar o projeto). Não use a `service_role` nem a `anon`. No pooler o usuário é `postgres.<ref>`, não só `postgres`.

Guarde essa URI só no Mac (arquivo local) ou nos secrets do GitHub. Não cole no git, no CHANGELOG nem no chat.

Formato esperado (Session pooler):

```text
postgresql://postgres.[ref]:SENHA@aws-0-REGIAO.pooler.supabase.com:5432/postgres
```

A região (`REGIAO`) vem na URI copiada do painel. Não invente o host.

---

## 2. Instalar o `pg_dump` (Terminal no Mac)

Abra o Terminal e confira:

```bash
pg_dump --version
```

Se o comando não existir:

```bash
brew install libpq
brew link --force libpq
```

Feche e abra o Terminal, depois `pg_dump --version` de novo.

---

## 3. Dump manual semanal (Terminal no Mac)

Crie uma pasta **fora** do repositório, por exemplo `~/Backups/cmm-notas`. Não salve o `.dump` dentro de `cmm-notas` (o git não deve ver isso).

```bash
mkdir -p ~/Backups/cmm-notas
cd ~/Backups/cmm-notas

# Cole a URI no lugar; as aspas evitam o shell quebrar a senha
export DATABASE_URL='postgresql://postgres.[ref]:SENHA@HOST:5432/postgres'

pg_dump "$DATABASE_URL" \
  --format=custom \
  --no-owner \
  --file="cmm-notas-$(date +%Y%m%d).dump"

ls -lh cmm-notas-*.dump
```

Confira se o arquivo tem tamanho razoável (não alguns bytes). Depois:

```bash
unset DATABASE_URL
```

Opcional: criptografar antes de copiar para Drive, iCloud ou outro disco.

```bash
# pede uma senha; gera o .dump.enc
openssl enc -aes-256-cbc -salt -pbkdf2 \
  -in "cmm-notas-$(date +%Y%m%d).dump" \
  -out "cmm-notas-$(date +%Y%m%d).dump.enc"
```

Guarde pelo menos as 4 últimas semanas. Apague dumps velhos à mão.

---

## 4. Teste de restauração (uma vez, e depois de mudar o processo)

Faça isso num banco **vazio** (projeto Supabase de teste, ou Postgres local). **Não** rode `pg_restore --clean` no banco de produção.

### Postgres local (Terminal no Mac)

```bash
brew install postgresql@16
brew services start postgresql@16

createdb cmm_restore_teste

pg_restore --no-owner --dbname="postgresql://localhost:5432/cmm_restore_teste" \
  ~/Backups/cmm-notas/cmm-notas-YYYYMMDD.dump
```

Confira as contagens:

```bash
psql "postgresql://localhost:5432/cmm_restore_teste" -c \
  "select
     (select count(*) from padrinhos) as padrinhos,
     (select count(*) from votos) as votos,
     (select count(*) from comentarios) as comentarios;"
```

Os números devem bater com o SQL Editor de **produção** (só leitura):

```sql
select
  (select count(*) from padrinhos) as padrinhos,
  (select count(*) from votos) as votos,
  (select count(*) from comentarios) as comentarios;
```

### Projeto Supabase de teste (navegador + Terminal)

1. Crie um projeto free separado.
2. Pegue a URI desse projeto (passo 1).
3. No Terminal:

```bash
export DATABASE_URL_TESTE='postgresql://...uri-do-projeto-de-teste...'

pg_restore --clean --if-exists --no-owner \
  --dbname="$DATABASE_URL_TESTE" \
  ~/Backups/cmm-notas/cmm-notas-YYYYMMDD.dump
```

4. Aponte um `.env.local` de teste para esse projeto e rode `/api/health` (passo 6).
5. Entre com uma conta de teste e confira uma nota já existente.

---

## 5. Dá para automatizar?

Sim. A Vercel Hobby não serve para isso. Duas opções reais:

### A. GitHub Actions (recomendado)

O repositório já está no GitHub (`kvnol/cmm-notas`). Um workflow semanal:

1. Instala o cliente Postgres no runner.
2. Lê `DATABASE_URL` de um **secret**.
3. Roda `pg_dump`.
4. Guarda o arquivo como artifact (ou envia para outro storage).

**Onde configurar (navegador)**

1. GitHub → repositório `cmm-notas` → **Settings → Secrets and variables → Actions**.
2. **New repository secret**: nome `DATABASE_URL`, valor = a URI do passo 1.

**Onde criar o workflow (editor ou Terminal, pasta do repo)**

Arquivo `.github/workflows/backup-db.yml` (ainda não está no repo; posso criar quando você pedir):

```yaml
name: Backup Postgres
on:
  schedule:
    - cron: "0 6 * * 0" # domingo 06:00 UTC ≈ 03:00 em Brasília
  workflow_dispatch: {}
jobs:
  dump:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: sudo apt-get update && sudo apt-get install -y postgresql-client
      - run: |
          pg_dump "$DATABASE_URL" --format=custom --no-owner \
            --file="cmm-notas-$(date -u +%Y%m%d).dump"
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
      - uses: actions/upload-artifact@v4
        with:
          name: cmm-notas-db
          path: cmm-notas-*.dump
          retention-days: 30
```

**Onde baixar o dump (navegador)**  
GitHub → **Actions** → execução **Backup Postgres** → artifact `cmm-notas-db`.

Limites: artifact fica no GitHub (fora do Supabase, que é o ponto). Quem tem acesso ao repo consegue baixar. Para um banco com telefones, o ideal depois é criptografar no workflow e/ou mandar para um bucket privado. Artifacts expiram (`retention-days`).

Para disparar na hora: **Actions → Backup Postgres → Run workflow**.

### B. launchd no Mac (se o computador fica ligado)

Agenda o dump no próprio Mac, gravando em `~/Backups/cmm-notas`. Falha se o Mac estiver desligado no horário. A URI fica num arquivo local com permissão `600`, fora do git.

A GitHub Actions continua melhor: não depende do Mac ligado.

### O que não automatiza o backup

- Cron da Vercel (`vercel.json`): só chama URL HTTP.
- SQL Editor do Supabase.
- Plano free do Supabase: backup automático pago / PITR não está incluso.

---

## 6. Health depois do deploy (Terminal)

Isto não substitui o dump. Só confere se o schema da API bate com o código.

No Mac, na pasta do projeto (o `.env.local` já tem o `CRON_SECRET`):

```bash
cd /Users/kvnol/Projects/cmm-notas
set -a && source .env.local && set +a

curl -sS -H "Authorization: Bearer $CRON_SECRET" \
  "https://padrinhoscmm.com.br/api/health"
```

`ok: true` indica que as colunas e tabelas esperadas estão visíveis na API. Sem o header, a rota responde 401.

---

## Se o `pg_dump` falhar

`could not translate host name "db.<ref>.supabase.co"`: a Direct connection é só IPv6. Volte ao passo 1 e copie a URI do **Session pooler**.

`password authentication failed`: a senha é a do banco, não a da API. Se esqueceu, redefina em **Project Settings → Database**.

Depois do dump: `unset DATABASE_URL`. Não deixe a URI no histórico se puder evitar; se a senha vazou, troque-a no painel.
