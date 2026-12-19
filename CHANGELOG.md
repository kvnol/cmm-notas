# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e o projeto adota [Semantic Versioning](https://semver.org/lang/pt-BR/).

> Versionamento retrospectivo: o app nasceu em `0.1.0` (scaffold) e só passou a ser
> versionado de fato em 2026-12-13. As seções abaixo refletem os marcos reais dos commits.

## [1.25.88] — 2026-12-19

### Alterado

- A seta dos selects fica à mesma distância da borda direita que o texto fica da esquerda, e gira ao abrir.

## [1.25.87] — 2026-12-19

### Corrigido

- As porcentagens do Top 5 mais e menos compatíveis voltam a ir do cinza ao vermelho, passando por amarelo e laranja.

## [1.25.86] — 2026-12-19

### Alterado

- As animações do modal no celular e a troca de página passam a usar camada própria na GPU. O fundo do modal some e aparece com opacidade, e o desfoque do header, da tabbar e do player some enquanto o modal está aberto.

## [1.25.85] — 2026-12-19

### Corrigido

- Os modais voltam a aparecer acima da página e encostam na borda superior do tabbar no celular. No mobile eles ocupam a largura toda, sobem de baixo para cima, descem ao fechar e ficam só com os cantos de cima arredondados. No desktop o posicionamento continua o de hoje, sem a sombra. O painel de notificações no celular permanece em tela cheia, sem essa animação.
- O login/voto e o “Não quero este” de Bem avaliados usam a mesma casca de modal (ajuste de layout em 2026-12-19; o fluxo de voto, dismiss e atribuição permanece o mesmo).

## [1.25.84] — 2026-12-19

### Corrigido

- No desktop, os links do menu “let's rock, [nome]” voltam a abrir perfil, Você vs. Podcast, segurança e o perfil público. O bloco da conta era montado duas vezes (desktop e mobile) e o clique era tratado como fora do menu.
- A home deixa de reescrever a URL do catálogo depois que a pessoa já saiu da página.

## [1.25.83] — 2026-12-19

### Alterado

- O título da home acompanha o filtro: “Catálogo de Iron Maiden”, “Catálogo de Classic Rock”.
- Banda, gênero e ano no filtro do catálogo passaram a ser listas com os valores já cadastrados.

## [1.25.82] — 2026-12-19

### Adicionado

- Cache do ranking no servidor, invalidado quando alguém vota, o admin altera álbum/caster/padrinho ou a conta é desativada.
- Cache local do ranking e dos filtros (ano, gênero, fonte) para reabrir a página sem recarregar tudo do zero.

## [1.25.81] — 2026-12-19

### Alterado

- Fundo dark de `#0A0A0A` para `#191919`. O vermelho de texto continua `#FF6B7A`: `#C8102E` nesse fundo fica em 2,99:1, abaixo do mínimo 4,5:1. Botões seguem em `#C8102E` com texto branco.

## [1.25.80] — 2026-12-19

### Adicionado

- Tema claro e escuro: no primeiro acesso o site segue o tema do aparelho; na Conta dá para escolher claro, escuro ou seguir o aparelho. Uma notificação única aponta essa opção.
- SW v6: página offline segue o tema do aparelho.

## [1.25.79] — 2026-12-19

### Adicionado

- Staff no `/admin`: sessão sozinha não basta — senha da conta + Google Authenticator (`cmm_admin_stepup`, 8 h). Conta com papel `admin`/`editor` passa a exigir senha no login.
- Rate limit de login no Postgres (`login_rate_limit.chave`), por IP **e** por telefone; fallback em memória se a migration ainda não rodou.
- Logout grava `sessao_jti` revogado, então o JWT antigo deixa de valer.
- `GET /api/health` (Bearer `CRON_SECRET` ou admin) confere tabelas/colunas esperadas. Migration `supabase/migrate-seguranca-operacao.sql` + tabela `schema_migrations`.
- Comentário novo aceita `client_id` (UUID) para o reenvio offline não duplicar.
- Fila offline guarda o `padrinhoId`; sync ignora item de outra conta.
- Consentimento antes do GA4; política de privacidade cita `via_reco`, `reco_sem_interesse` e o rate limit no banco.
- Casters: `confirmado_em` / `confirmado_por` / `trecho_inicio_seg`; transcrição entra como proposta até o admin salvar. Público e média só usam notas confirmadas.
- Export CSV de padrinhos registra `admin.padrinhos.export` no log de ações.
- `docs/BACKUP.md` (pg_dump semanal + teste de restauração).

### Alterado

- SW v5: não cacheia navegações nem respostas `private`/`no-store`; login e logout limpam caches de páginas/API.
- Links de markdown e redes do perfil: só `http(s)`, `rel="noopener noreferrer nofollow"`. Foto: teto 8 MB no cliente, resize 320 px, teto ~280 KB no servidor.
- Comparação de `ADMIN_SECRET` / `CRON_SECRET` em tempo constante.
- Exclusão definitiva anonimiza `acoes_log` (ator e alvo padrinho).
- README: Next 15, tags de papel, staff com senha+TOTP. Compatibilidade continua descrita como inspirada no Tasteometer.

### Segurança

- Cookie de sessão já era `HttpOnly`. O JWT ainda carrega o telefone (dado pessoal); o logout invalida o `jti` no banco.
- Com `service_role`, o RLS não autoriza sozinho: rotas sensíveis checam sessão e dono; testes em `tests/authz-rotas.test.ts`.

### Medição

- Entre `1.25.31` e `1.25.78` a série **não** ficou homogênea. Mudanças que tocam exposição ou copy da reco/onboarding/vs-podcast/voto: `1.25.56` (menos texto, inclusive onboarding), `1.25.65` (home: bem avaliados abaixo do catálogo; link Você vs podcast na Conta), `1.25.66` (Bem avaliados entre filtros e a grade). `1.25.49` muda o arredondamento da média dos casters (nota do podcast), o que altera o gabarito de vs-podcast. A leitura de janeiro deve tratar a janela como série com esses cortes, ou restringir a SQL `via_reco` a partir do Ready da `1.25.31` e anotar estes deploys.
- A partir desta versão: **congelar** Bem avaliados, onboarding, vs-podcast, voto e atribuição até a leitura formal.

## [1.25.78] — 2026-12-19

### Alterado

- Contraste WCAG: `cmm-red` de texto sobe para `#FF6B7A` (≥4.5:1 no dark); botões/preenchimentos ficam em `cmm-red-solid` (`#C8102E`); iniciais do avatar em branco no vermelho sólido.

## [1.25.77] — 2026-12-19

### Alterado

- Capas gstatic (ex.: Google thumb manual) passam pelo `next/image` (AVIF/WebP, `quality=60`, `sizes` mais apertado) — “Improve image delivery” do PageSpeed.

## [1.25.76] — 2026-12-19

### Alterado

- Capas: Deezer/iTunes em 250/500 (nunca 1000×1000 no client) + `next/image` WebP/AVIF `quality=70` — corta ~2 MB do payload inicial do PageSpeed.

## [1.25.75] — 2026-12-19

### Alterado

- Menos JS inicial: gtag só após idle/interação/~4s; `notificacoes-shared` evita puxar Supabase no client (Header).

## [1.25.74] — 2026-12-19

### Alterado

- `browserslist` moderno + stub do `polyfill-module` do Next (at/flat/hasOwn…) — some o aviso Legacy JavaScript no PageSpeed.

## [1.25.73] — 2026-12-19

### Alterado

- `preconnect` / `dns-prefetch` para Deezer e gstatic (capas) — encurta a critical path do LCP.

## [1.25.72] — 2026-12-19

### Alterado

- Catálogo: primeiras 4 capas com `priority` / `fetchPriority=high` (sem lazy) para LCP no PageSpeed.

## [1.25.71] — 2026-12-19

### Alterado

- Next.js 15.5 + React 19; `experimental.inlineCss` — CSS Tailwind no HTML (fim do request render-blocking ~9 KB no PageSpeed).

## [1.25.70] — 2026-12-19

### Adicionado

- Notificações importantes: virou Admin/Editor; entrou como caster com nota num programa (migration `migrate-notificacoes-papel-caster.sql`).

## [1.25.69] — 2026-12-19

### Alterado

- Tags Admin/Editor saem de baixo dos avatares; aparecem no perfil público, ao lado do nome.

## [1.25.68] — 2026-12-19

### Alterado

- Capas: URL Deezer/iTunes no tamanho certo (500 no card, 250 no thumb) + `next/image` WebP/AVIF — menos ~2–3 MB no PageSpeed.

## [1.25.67] — 2026-12-19

### Alterado

- Catálogo: busca ao digitar (debounce ~320ms), sem precisar de Enter.

## [1.25.66] — 2026-12-19

### Alterado

- Home: nada abaixo do scroll infinito — Últimos no topo (faixa); Bem avaliados entre filtros e a grade (só com catálogo sem filtro).

## [1.25.65] — 2026-12-19

### Adicionado

- Player: Media Session (lock screen / control center) + restaura episódio/posição após reload.
- Transição suave (fade/slide) entre rotas.
- Tela offline com atalhos de cache, retry e aviso de fila de votos.
- Links legais / app na Conta (Privacidade, Termos, Você vs podcast).

### Alterado

- Home: catálogo como ação principal; bem avaliados e últimos padrinhos abaixo.
- Safe-area: player, FAB random e toasts respeitam home indicator quando não há tab bar.

## [1.25.64] — 2026-12-19

### Adicionado

- Navegação mobile em **barra inferior** (Início, Ranking, Batalhas, Padrinhos, Conta) + `viewport-fit` / safe-area; rodapé legal só no desktop.

## [1.25.63] — 2026-12-18

### Alterado

- Ranking: faixa de tags com `py-2` e `px-4` no scroller interno.

## [1.25.62] — 2026-12-18

### Alterado

- Ranking: header dos blocos sem borda/padding lateral; título e abas com `px-4`; faixa de tags full-bleed; número da lista sem `w-6`.

## [1.25.61] — 2026-12-18

### Alterado

- Ranking: filtro Podcast/Padrinhos em estilo de abas; tags de ano/gênero numa faixa com fundo `black/20`.

## [1.25.60] — 2026-12-18

### Removido

- Emoji 💀 (caveirinhas) nas notas — não ficou bom na UI.

## [1.25.59] — 2026-12-18

### Alterado

- Notas com 💀 (caveirinhas) — a métrica clássica do CMM (“0 a 10 caveirinhas”).

## [1.25.58] — 2026-12-18

### Alterado

- Highlight de ranking no álbum (vindo da notificação): contagem rápida entre posições em vez de salto direto.

## [1.25.57] — 2026-12-18

### Alterado

- Página do álbum: badges Podcast/Padrinhos maiores, com chevron sutil indicando detalhe ao clicar.

## [1.25.56] — 2026-12-18

### Alterado

- Tom de UI mais de app: menos textos explicativos (player, Deezer, auth, catálogo, onboarding, toasts offline etc.).

## [1.25.55] — 2026-12-18

### Corrigido

- Presença online: heartbeat só com interação (não fica verde só com a aba aberta); expiração local em 3 min; `/api/presenca` sem cache (SW v4).

## [1.25.54] — 2026-12-18

### Alterado

- Página do álbum: nota do podcast clicável como a dos padrinhos (ex.: `8 notas`); modal dos casters sem o link “ver notas dos casters”.

## [1.25.53] — 2026-12-18

### Adicionado

- Indicador **online**: borda verde no avatar dos padrinhos com sessão ativa no site (heartbeat + `presenca_em`). Migration `migrate-padrinhos-presenca.sql`.

## [1.25.52] — 2026-12-18

### Alterado

- Página do álbum: clique na nota dos padrinhos abre modal com abas **Quem votou** e **Distribuição de votos** (seção removida da página).

## [1.25.51] — 2026-12-18

### Alterado

- Página do álbum: notas dos casters em modal a partir de **ver notas dos casters** sob a nota do podcast (cards removidos da página).

## [1.25.50] — 2026-12-18

### Alterado

- Página do álbum: casters na coluna da capa (lista vertical, avatar 48px); distribuição de votos em modal a partir de **Quem votou**.

## [1.25.49] — 2026-12-18

### Alterado

- Média das notas dos casters: arredonda **sempre para cima** na 1ª casa (ex.: 7,28 → 7,3).

## [1.25.48] — 2026-12-17

### Adicionado

- Perfil do caster: mostra quantos **programas** participou (notas vinculadas em álbuns).

## [1.25.47] — 2026-12-17

### Alterado

- Admin do álbum: **Salvar álbum** grava também as notas dos casters (sem botão separado).

## [1.25.46] — 2026-12-17

### Corrigido

- Notas de casters: `GRANT` na migration + mensagens de erro reais (permission denied não mascara mais como “tabela ausente”). `fix-album-notas-casters-grants.sql` se a tabela já existia sem permissão.

## [1.25.45] — 2026-12-17

### Adicionado

- Vínculo caster ↔ padrinho nos dois sentidos: no álbum (vincular/desvincular) e no admin de padrinhos (**Marcar caster** + **Mesclar órfãs** para notas em texto puro com o mesmo nome).

## [1.25.44] — 2026-12-17

### Adicionado

- Notas dos **casters** por álbum (`album_notas_casters` + `padrinhos.eh_caster`): admin cadastra nome livre ou vincula padrinho (marca caster); álbum mostra breakdown sob a nota do podcast; avatar com ícone de microfone. Migration `migrate-album-notas-casters.sql`.

## [1.25.43] — 2026-12-17

### Alterado

- Notificação de nota menor: abre o álbum em **Quem votou** e destaca a pessoa (~3,5s).

## [1.25.42] — 2026-12-17

### Alterado

- Ranking: bloco **Álbuns por gênero** (tags A–Z); legenda do álbum abre o ranking no bloco certo (geral / ano / gênero) com a aba e o álbum destacados.

## [1.25.41] — 2026-12-17

### Alterado

- Notificação de nota menor: abre o álbum na **Distribuição** e destaca a faixa da nota no gráfico (~3,5s).

## [1.25.40] — 2026-12-17

### Alterado

- Notificação de ranking: **substituível** (1 por álbum+recorte); preserva a posição inicial da sequência; se voltar ao baseline, remove o aviso. Migration `migrate-notificacoes-ranking-unico.sql`.

## [1.25.39] — 2026-12-17

### Alterado

- Notificação de ranking: link vai para a **página do álbum** com highlight no recorte que mudou (animação subir/descer + cor ~3,5s).

## [1.25.38] — 2026-12-17

### Alterado

- Perfil do padrinho: tops deixam claro que dá para votar — label “Dê uma nota para este top”, média à direita; com nota própria, faixa vermelha **Sua nota** como no card do álbum.

## [1.25.37] — 2026-12-17

### Alterado

- Notificações: paginação **por dia** (fuso America/Sao_Paulo); polling do sino só pede `nao_lidas` (`?resumo=1`); “Carregar dia anterior” no painel.

## [1.25.36] — 2026-12-17

### Adicionado

- Aviso de completude do perfil: “Seu perfil está X% preenchido…” na home (dispensável) e barra no editor; conta foto, nickname, ≥1 rede e Top 5 bandas/álbuns/músicas.

## [1.25.35] — 2026-12-17

### Alterado

- Notificações: abas **Importante** (seguidores, mensagens, batalhas, notas) e **Geral** (ranking, novo álbum/padrinho); badge por aba; “marcar todas” só a aba atual.

## [1.25.34] — 2026-12-17

### Alterado

- Batalhas: o card/linha inteira do item vota (não só a seta); contagem continua abrindo “quem votou”.

## [1.25.33] — 2026-12-17

### Corrigido

- Batalhas (mobile): títulos dos confrontos compactos deixam de truncar numa linha — quebram em até **2 linhas** (`line-clamp-2`).

## [1.25.32] — 2026-12-17

### Adicionado

- Página do álbum: legenda de posição no ranking (média padrinhos) **abaixo da capa** — geral (≥5 votos), ano e gênero — alinhada às notificações de movimento; link para `/ranking`.

## [1.25.31] — 2026-12-17

### Adicionado

- **Atribuição no banco:** colunas `via_reco` (`galera`\|`random`), `reco_exibido_em`, `reco_posicao` em `votos` (migration `supabase/migrate-votos-via-reco.sql`). Cliente envia a marca do `localStorage` no 1º voto; servidor valida janela ≤14d / não futuro; edição de nota **não** sobrescreve; malformação → nota salva sem marca. `localStorage` limpo após sucesso.
- **Meta mensurável por SQL:** padrinhos distintos com `via_reco` not null no período (não depende de GA/aparelho). Clique→nota continua GA (cliques) + banco (notas).

### Alterado

- GA4: `vs_podcast_vista` e `onboarding_start` / `_5_notas` / `_8_notas` passam `faixa_notas` (não `n_notas` exato), alinhado a `reco_*`.

### Medição

- Atribuição server-side **só vale para votos a partir desta versão** (após migration + deploy). Votos anteriores ficam com `via_reco` NULL (= sem atribuição registrada, não “sem reco”). Confirmado pré-deploy: 1983 votos com as 3 colunas presentes e **todas null** (sem default).
- **Janela formal = 4 semanas a partir do deploy Ready da 1.25.31** (não desde 16/12). **13/01** = checkpoint intermediário; **leitura formal = Ready + 28 dias** (se Ready ainda em 17/12 → **14/01/2027**).
- **Deploy Ready (início da janela):** _preencher — YYYY-MM-DD HH:MM America/Sao_Paulo / HH:MM UTC_ → leitura formal **+28 dias**.
- **Filtro SQL:** `votos.criado_em >= <início UTC>` (e `via_reco is not null`). Excluir `padrinho_id` de contas de teste/staff usadas no smoke (listar aqui após o smoke) **ou** apagar esses votos/`reco_sem_interesse` de teste.
- GA/`localStorage` até o deploy continua como piso/histórico; não misturar com a série `via_reco`.

## [1.25.30] — 2026-12-17

### Corrigido

- Você vs. Podcast: loader não falhava mais em silêncio pedindo `qtd_votos` em `albuns` (coluna só existe em `albuns_com_stats`) — quem tinha dezenas de notas via “faltam 8”. Limiar continua **8**, não 100.

## [1.25.29] — 2026-12-16

### Adicionado

- **Onboarding 0→8** (home + álbum `?onboarding=1`): barra única até 8; card com álbum popular + “Não conheço, mostrar outro”; pós-voto “Nota salva! Faltam N. Que tal este?”; eventos `onboarding_start` / `_album_*` / `_primeira_nota` / `_5_notas` / `_8_notas` / `_top5_ok`
- Conferência dos zeros: `docs/onboarding-zeros.md` (5 públicos + 1 admin excluído)

## [1.25.28] — 2026-12-16

### Corrigido / medição (antes do checkpoint 30/12)

- **Atribuição:** `localStorage` 14d (não GA4); `reco_random` / “Sortear um da lista” conta como exibição; GA `reco_exibida` 1×/álbum/sessão via `sessionStorage`. **Piso:** troca de aparelho e Safari ~7d sem uso podem apagar storage → meta de 13/01 lê como subcontagem.
- Você vs. Podcast: concordância só `|Δ| ≤ 1`; exclui o que já está em discordam.
- Reco: título **Bem avaliados pela galera**; botão **Sortear um da lista**; carrossel horizontal; galera no formato do catálogo (`0.0` + votos); previsão inteira em 8–15 notas; `faixa_notas` nos eventos (não contagem exata); **Desfazer** dismiss.

## [1.25.27] — 2026-12-16

### Adicionado

- **Bem avaliados pela galera** (home, ≥8 notas): média suavizada (m=5), mín. 5 votos, diversidade, sorteio top 30, “Não quero” (`reco_sem_interesse`), previsão user+viés+podcast
- Eventos GA4 `reco_*`; atribuição 14d; migration `reco_sem_interesse` (aplicada)


### Alterado

- Você vs. Podcast: resumo em **% de afinidade de notas com o podcast** (`P = 1 − MAE/10`); MAE só como detalhe; discórdias só com `|Δ| ≥ 1,5` (desempate por votos da galera)

### Meta — lançamento da seção (relógio 4 semanas)

- **Data de lançamento:** 2026-12-16 → leitura formal **13/01/2027** (4 semanas)
- **Checkpoints:** **30/12/2026** (só saúde dos eventos GA4, sem veredito); **13/01/2027** (leitura formal; estender janela se menos de 15 `reco_clicada` ou tráfego de fim de ano baixo). Leitura de `reco_avaliada_14d` é **piso** (atribuição em localStorage — ver `[1.25.28]`).
- **Episódios CMM no catálogo (mais recentes no lançamento):** #794, #793, #791, #789, #788
- **Sanity Hit@10 (mín. 5 votos):** galera suavizada LOO — sem filtro 16,2% (242/1497); com mín. 5 → **23,0%** (238/1034). Filtro **não custa** precisão (pool menor, álbuns mais conhecidos). Ver `scripts/results/hit10-sanity-min-votos.json`. Diversidade na UI permanece.
- Spec onboarding **0→8**: `docs/spec-onboarding-0-5.md` (barra única até 8; próximo disco após voto; “não conheço”; álbum inicial por popularidade; eventos `onboarding_5_notas` / `onboarding_8_notas` / `onboarding_top5_ok`; metas em contagens)

## [1.25.26] — 2026-12-16

### Adicionado

- **Você vs. Podcast** (`/voce-vs-podcast`): afinidade (MAE), top 5 concordâncias e top 3 discórdias com direção (“você deu X, o podcast deu Y”); estado “faltam N notas” abaixo de 8; nav para logados; eventos `vs_podcast_vista` / `vs_podcast_album_click` (sem ID do padrinho)
- Spec UI camada 1: `docs/spec-camada1-ui.md`

## [1.25.25] — 2026-12-16

### Adicionado

- Avaliação offline: `scripts/leave-one-out-reco.ts` (+ JSON em `scripts/results/`) — LOO sem vazamento, baselines, Hit@10, Spearman, cobertura, bootstrap por usuário, experimento de gênero

### Decisão

- **Recomendação por vizinhança (camada 2) adiada.** Critério fixado antes da execução: MAE ≥5% abaixo do melhor baseline com IC (bootstrap por usuário), Hit@10 melhor e cobertura >70%. Resultado: MAE macro 3% pior (IC [−0,10; −0,002]); Hit@10 e cobertura passaram. Lançada só a camada 1 (galera + podcast + viés). Reavaliar com o mesmo critério quando o total de votos dobrar (~3.900) ou houver ≥15 usuários na faixa de 16 a 40 notas. Só em 40+ notas a c2 ganhou em MAE (0,74 contra 0,77). Não usar configs escolhidas pós-hoc (ex.: score² sem centrar) para reabrir a decisão.
- **Gênero na camada 1: não entra.** Experimento único (`média por gênero + viés + podcast`) vs melhor baseline: melhoria ~1% com IC incluindo zero. Manter `user + viés + podcast` sem média por gênero.

### Meta do produto (fixada antes da UI — camada 1)

- **Quem conta:** padrinhos com ≥8 notas que viram a seção “Bem avaliados que você ainda não ouviu” ≥1 vez (~31 pessoas).
- **Faixas em 4 semanas** (padrinhos distintos com ≥1 `reco_avaliada_14d`):
  - **≥10:** sucesso.
  - **3 a 9:** manter e **reavaliar em 8 semanas**, olhando também a taxa clique→nota (quando válida).
  - **menos de 3 avaliações** vindas da seção: desligar ou rever a UI.
- **Taxa clique→nota:** meta ≥**1/3** (`reco_clicada` → `reco_avaliada_14d`), mas **só concluir com ≥15 `reco_clicada`**. Abaixo disso, reporte contagens sem veredito.
- **Contrafactual (indício):** notas/semana por padrinho ativo nas 4 semanas antes vs 4 depois — sem grupo de controle.
- **Contexto nos eventos:** `posicao`, `origem` (`galera` \| `random`), `tem_nota_podcast`; `reco_exibida` só no viewport (1×/álbum/sessão); `reco_avaliada_14d` se o álbum foi exibido ao padrinho nos 14d (mesmo voto pelo catálogo), com flag se houve clique na reco. **Sem ID/nome do padrinho** nos eventos.
- **Funil GA4:** `reco_exibida` → `reco_clicada` → `reco_avaliada_14d` (+ `vs_podcast_vista` / `vs_podcast_album_click`).
- **Sazonalidade:** registrar data de lançamento e episódios CMM publicados na janela. Fim de ano (dez/jan) tende a menos tráfego — se cair muito, **estender a janela** antes de concluir falha.
- **Ordem de construção:** (1) Você vs. Podcast → (2) bem avaliados + Random top 30 + eventos → (3) onboarding 0→8 em paralelo.
- Spec: `docs/spec-camada1-ui.md`.

## [1.25.24] — 2026-12-16

### Corrigido

- Perfil: carrega votos com paginação (evita truncar em ~1000 linhas do PostgREST e distorcer notas / compatibilidade)

## [1.25.23] — 2026-12-16

### Alterado

- UI: páginas alinhadas ao grid do header (`max-w-7xl`) — álbum, perfil, ranking, batalhas, padrinhos etc. deixam de usar larguras menores

## [1.25.22] — 2026-12-16

### Corrigido

- Podcast: prioriza `CMM #N` do título sobre `itunes:episode` (tags defasadas no feed — ex.: Rust in Peace #111 puxava o MP3 do #112)

## [1.25.21] — 2026-12-15

### Alterado

- UI: rodapé sempre no fim da viewport quando o conteúdo é curto (`body` em coluna flex)

## [1.25.20] — 2026-12-15

### Corrigido

- Catálogo: paginação não repete álbuns (append imediato + refs sincronizados; ordenação da API com desempate por `id`)

## [1.25.19] — 2026-12-15

### Corrigido

- UI: remove `app/loading.tsx` do catálogo (vazava no perfil e demais rotas); skeleton próprio em `/perfil` e `/padrinho/[id]`

## [1.25.18] — 2026-12-15

### Adicionado

- UI: placeholders de loading (skeleton) no catálogo, ranking, batalhas, comentários e rotas principais — reduz pulo de layout no carregamento

## [1.25.17] — 2026-12-15

### Corrigido

- Catálogo: “Sua nota” só com voto real do padrinho logado — APIs/páginas com `meu_voto` passam a `private, no-store` (CDN não misturava mais votos); service worker deixa de cachear `/api/albuns`

## [1.25.16] — 2026-12-15

### Corrigido

- Compatibilidade: robustez numérica no limiar de C (epsilon 1e-9, mesmo do arredondamento) — sem mudança de comportamento esperada, só na fronteira float

## [1.25.15] — 2026-12-15

### Alterado

- Compatibilidade: match só por estilo específico (0,25) marca `tem_afinidade_top` e “Poucos dados”; tags genéricas (Rock/Metal) continuam em “Sem dados em comum”
- Contagens do anel = só itens reais (bandas/álbuns/músicas/notas/batalhas); estilo entra no S_top e no rótulo, não nessas contagens
- Top sozinho não passa de C ≈ 0,214; com outro pilar (notas ou batalhas), C pode ≥ 0,3 e o % aparece com S_top só por estilo — intencional (testado)

## [1.25.14] — 2026-12-15

### Alterado

- Compatibilidade: “Poucos dados” só com overlap real (bandas/álbuns/músicas/notas/batalhas); C > 0 sem match ou só tags genéricas → “Sem dados em comum”

## [1.25.13] — 2026-12-15

### Alterado

- Compatibilidade: três estados de UI (suficiente / poucos / nenhum) — overlap abaixo do piso vira “Poucos dados”, não “Sem dados em comum”

## [1.25.12] — 2026-12-15

### Alterado

- UI: remove textos explicativos longos do ranking, perfil e anel (títulos e contagens bastam)

## [1.25.11] — 2026-12-15

### Alterado

- Compatibilidade: remove texto técnico do anel (Tasteometer/pisos ficam só no código)

## [1.25.10] — 2026-12-15

### Corrigido

- Compatibilidade: Top 5 mais/menos ignora pares com “Poucos dados” (não mostra mais 100% fantasma)

## [1.25.9] — 2026-12-15

### Alterado

- Compatibilidade: log `[compat]` amostra 1/10 (COMPAT_LOG_SAMPLE); campos só agregados, sem IDs/slugs

## [1.25.8] — 2026-12-15

### Adicionado

- Compatibilidade: constantes calibráveis num único bloco; `algoritmo_versao` + `pilares_ativos` no resultado; log anonimizado `[compat]` para calibração

### Alterado

- Compatibilidade: spec Tasteometer fechada (confiança no peso, C global ≥ 0,3, pisos ≥2, Top com n/n̄, half-up com epsilon)

## [1.25.7] — 2026-12-15

### Alterado

- Compatibilidade: epsilon no half-up; piso do Top exige ≥2 nos dois lados; n (posição) vs n̄ (confiança) e confiança por tamanho de lista documentados

## [1.25.6] — 2026-12-15

### Alterado

- Compatibilidade: arredondamento half-up explícito (ex.: 80,51 → 81%); limiar C=0,3 documentado (Top/batalhas sozinhos nunca bastam; notas sozinhas ≥8); n̄ do Top = média dos max(|A|,|B|) por lista

## [1.25.5] — 2026-12-15

### Alterado

- Compatibilidade: massa de evidência global Σ w·c (pilar único fraco → “poucos dados”); Top 5 com piso ≥2 e confiança por tamanho; ordem gulosa e desempate por posição documentados

## [1.25.4] — 2026-12-15

### Alterado

- Compatibilidade: confiança por amostra vai para o peso do pilar (não multiplica o score); piso ≥2 também nas batalhas; anel mostra “sem dados em comum” quando nenhum pilar se aplica

## [1.25.3] — 2026-12-15

### Alterado

- Compatibilidade: confiança bayesiana também nas batalhas (k=2); pilar de notas só entra no peso com ≥2 álbuns em comum (1 ainda aparece na contagem)

## [1.25.2] — 2026-12-15

### Alterado

- Compatibilidade: ignora gêneros genéricos (Rock, Metal, Pop…) na afinidade 0,25 — só estilos/subgêneros do cadastro contam

## [1.25.1] — 2026-12-15

### Adicionado

- Compatibilidade Top 5: afinidade por gênero do cadastro do álbum (0,25), além de item exato (1,0) e mesma banda (0,5)

## [1.25.0] — 2026-12-15

### Alterado

- Compatibilidade: algoritmo estilo Last.fm — notas só na interseção com suavização bayesiana; Top 5 em camadas (álbum/faixa exata ou mesma banda); batalhas por concordância no confronto; pesos dinâmicos (50/30/20) redistribuídos quando um pilar falta (mitiga cold start)

## [1.24.5] — 2026-12-15

### Alterado

- Ranking: “Álbuns/Bandas com melhores médias” não exige mais 5+ votos (basta ter nota/voto)

## [1.24.4] — 2026-12-15

### Adicionado

- Ranking: filtro podcast / padrinhos em “Álbuns com melhores médias” (junto com as tags de ano)

## [1.24.3] — 2026-12-15

### Adicionado

- Rodapé: crédito “Desenvolvido com amor por Kevin Oliveira”

## [1.24.2] — 2026-12-15

### Alterado

- Ranking: “Álbuns com melhores médias” usa tags de ano em lista horizontal (só anos com álbum; crescente; mais antigo pré-selecionado)

## [1.24.1] — 2026-12-15

### Adicionado

- Ranking: filtro podcast / padrinhos / ambos em “Bandas com melhores médias” (além do filtro por ano)

## [1.24.0] — 2026-12-15

### Alterado

- `ACCESS_CODE`: site continua público; código só no cadastro de conta nova (quando a env estiver definida). Login de quem já é padrinho não pede o código

## [1.23.5] — 2026-12-15

### Alterado

- Admin: editor de álbum de volta ao topo da lista; ao salvar, fecha e rola/foca a linha do álbum

## [1.23.4] — 2026-12-15

### Corrigido

- Admin: com editor aberto, tabela sem scroll horizontal e formulário com largura máxima da viewport

## [1.23.3] — 2026-12-15

### Alterado

- Admin: editor do álbum abre logo acima da linha; permanece aberto após salvar (fecha só em Cancelar ou ao editar outro)

## [1.23.2] — 2026-12-15

### Corrigido

- Admin: edição de álbum fora da tabela larga (sem scroll horizontal; formulário cabe na viewport)

## [1.23.1] — 2026-12-15

### Alterado

- `npm run enrich`/`sync`: log verboso por álbum (busca, fontes, alterações); use `--quiet` para silenciar

## [1.23.0] — 2026-12-15

### Alterado

- Enrichment de gêneros: MusicBrainz trocado por Discogs (`style` + `genre`; requer `DISCOGS_TOKEN`)

## [1.22.1] — 2026-12-15

### Adicionado

- Admin: botão para enriquecer gêneros do álbum via Discogs na edição/cadastro

## [1.22.0] — 2026-12-15

### Adicionado

- Enrichment de gêneros via Discogs (após troca do MusicBrainz), mesclado no sync e no admin

### Alterado

- Sync de metadados: mescla novos gêneros mesmo quando o álbum já tem poucas tags; álbuns com <3 gêneros entram na fila de enrich

## [1.21.1] — 2026-12-15

### Adicionado

- Admin de álbuns: gêneros como tags (vírgula) com autocomplete dos já usados no catálogo

## [1.21.0] — 2026-12-15

### Adicionado

- Notificação quando o álbum sobe/desce no ranking geral (além de ano/gênero)
- Ranking: álbuns e bandas com melhores médias, com filtro por ano

## [1.20.9] — 2026-12-15

### Adicionado

- Ranking: top da galera (média com ≥5 votos), mais votados e maior briga (podcast × padrinhos)

### Alterado

- Ranking: maiores/menores notas de padrinho exigem pelo menos 10 notas

## [1.20.8] — 2026-12-15

### Removido

- Ranking: blocos de padrinhos com mais seguidores e com maiores/menores médias

## [1.20.7] — 2026-12-14

### Adicionado

- Comentários do álbum: tag com a nota do padrinho que comentou

## [1.20.6] — 2026-12-14

### Alterado

- Notificações: ícone por tipo e fundo vermelho com baixa opacidade nas não lidas

## [1.20.5] — 2026-12-14

### Alterado

- Votos das batalhas ficam ocultos na fase ativa e só aparecem quando a rodada é finalizada (suspense)

## [1.20.4] — 2026-12-13

### Corrigido

- Contagem de votos na batalha alinhada ao modal (mesma query de votos, sem join frágil; contador atualiza ao abrir a lista)

## [1.20.3] — 2026-12-13

### Adicionado

- Admin de álbuns: ordenação ao clicar no cabeçalho de cada coluna

## [1.20.2] — 2026-12-13

### Alterado

- Sincronização com a planilha ocultada e desativada no admin (a planilha não é mais atualizada)

## [1.20.1] — 2026-12-13

### Alterado

- Admin de álbuns: tabela sempre visível com paginação e filtro; todas as colunas com scroll horizontal; edição por célula (Enter/blur salva)

## [1.20.0] — 2026-12-13

### Alterado

- Admin de álbuns: cadastro em modal; listagem estilo WordPress (texto, sem capas) com edição inline ao clicar no título

## [1.19.0] — 2026-12-13

### Alterado

- Compatibilidade entre padrinhos: tops (peso 10, mesma posição vale mais), notas em álbuns (peso 5, notas próximas valem mais) e votos iguais em confrontos de batalha (peso 2)

## [1.18.2] — 2026-12-13

### Corrigido

- Modal de notificações em tela cheia (menor que 560px) passa por portal no `body` com z-index acima do header

## [1.18.1] — 2026-12-13

### Corrigido

- Comentários detectam URLs soltas (`http`/`https`/`www`), tornam clicáveis e encurtam rótulos longos com reticências para não estourar o layout
- Em telas menores que 560px, notificações abrem em tela cheia para não quebrar o scroll horizontal

## [1.18.0] — 2026-12-13

### Adicionado

- Fixar comentários no mural (álbum/batalha: editores e admins; perfil: só o dono)
- Migração `supabase/migrate-comentarios-fixar.sql`

## [1.17.0] — 2026-12-13

### Adicionado

- Notificação para o padrinho quando alguém o segue
- Migração `supabase/migrate-notificacoes-novo-seguidor.sql`

## [1.16.1] — 2026-12-13

### Corrigido

- Pageviews do Google Analytics na primeira carga (o tracker não esperava o `gtag` carregar)

## [1.16.0] — 2026-12-13

### Adicionado

- No ranking, bloco de padrinhos com mais seguidores

## [1.15.0] — 2026-12-13

### Adicionado

- Seguir um padrinho, com modal para escolher quais ações geram notificação (notas, Top 5, comentários, mural e batalhas)
- Migração `supabase/migrate-seguir.sql`

## [1.14.0] — 2026-12-13

### Adicionado

- Mural de comentários nas batalhas (respostas, curtidas e aviso para quem criou)
- Migração `supabase/migrate-comentarios-batalha.sql`

## [1.13.0] — 2026-12-13

### Adicionado

- No perfil público, Top 5 padrinhos mais compatíveis e Top 5 menos compatíveis, com porcentagem

## [1.12.0] — 2026-12-13

### Adicionado

- Notificações de batalha (nova, rodada/encerramento, avançou/eliminado para quem votou)
- Aviso de comentário no álbum que você já votou (no máximo a cada 8 horas por álbum)
- Aviso de compatibilidade alta e de item em comum no Top 5
- Aviso de movimento no ranking do ano ou do gênero (no máximo 1 por dia por recorte)
- Migração `supabase/migrate-notificacoes-engajamento.sql`

## [1.11.0] — 2026-12-13

### Adicionado

- Notificação para todos os padrinhos quando um álbum novo entra pelo admin ou pela sincronização da planilha
- Migração `supabase/migrate-notificacoes-novo-album.sql`

## [1.10.0] — 2026-12-13

### Adicionado

- Notificação para todos os padrinhos ativos quando alguém se cadastra
- Migração `supabase/migrate-notificacoes-novo-padrinho.sql`

## [1.9.1] — 2026-12-13

### Corrigido

- Mural do perfil: listagem quebrava porque o comentário aponta para o autor e para o dono do perfil (join explícito em `padrinho_id`)

## [1.9.0] — 2026-12-13

### Adicionado

- Mural de recados públicos no perfil do padrinho (acima dos álbuns com nota)
- Respostas, curtidas e aviso no sino quando alguém escreve no seu mural
- Migração `supabase/migrate-comentarios-perfil.sql`

## [1.8.0] — 2026-12-13

### Adicionado

- Notificação quando alguém dá nota **menor** que a sua no mesmo álbum
- Migração `supabase/migrate-notificacoes-voto-menor.sql` (se a tabela de avisos já existia)

## [1.7.0] — 2026-12-13

Notificações in-app no header.

### Adicionado

- Sino no header (ao lado da conta) com lista de notificações e badge de não lidas
- Aviso quando alguém responde ou curte um comentário seu
- Aviso quando alguém dá nota em um top do seu perfil
- Migração `supabase/migrate-notificacoes.sql`

## [1.6.0] — 2026-12-13

Ordenação das notas no perfil público.

### Adicionado

- No perfil de um padrinho, ordenar “Álbuns com nota” por mais recentes, maior nota ou menor nota

## [1.5.0] — 2026-12-13

Log de ações no admin e proteção de administradores.

### Adicionado

- Log de ações (audit) no painel: login, perfil, segurança, notas, comentários, exclusão de conta, sync e gestão
- Resultado sucesso/erro em cada registro; em erro, detalhe sanitizado (sem senhas, tokens ou e-mails completos)
- Aba visível e API acessível **somente ao master** (`ADMIN_SECRET` em `/admin`)
- Migração `supabase/migrate-acoes-log.sql`

### Alterado

- Só o master pode rebaixar, desativar ou remover outro padrinho com papel `admin`

## [1.4.0] — 2026-12-13

App instalável, podcast no site, ordenações novas e direitos do padrinho.

### Adicionado

- PWA: instalar na tela inicial, cache do visitado e fila offline de votos/comentários
- Google Analytics 4 (funis e eventos)
- Player do podcast na página do álbum (RSS Anchor) + player persistente entre rotas
- Ordenação do catálogo por mais notas dos padrinhos e por mais comentários
- Badge de quantidade de comentários nos cards
- Exclusão de conta com desativação de 7 dias e purge automático
- Páginas de Privacidade e Termos de uso

### Corrigido

- Logout / menu do header mais estável
- Zoom indesejado em campos de formulário no iOS

## [1.3.0] — 2026-12-11 / 2026-12-12

Operação do catálogo e papéis da equipe.

### Adicionado

- Edição de álbuns no admin
- Papéis `admin` / `editor` (substitui o boolean antigo)
- Gestão de membros no painel

### Corrigido

- Acesso de membro/admin
- Envio de e-mail de recuperação de senha (Resend)

## [1.2.0] — 2026-12-10

Camada social e conta do padrinho.

### Adicionado

- Página de perfil público
- Top 5, médias e compatibilidade entre padrinhos
- Nickname / slug de perfil
- Senha, e-mail e 2FA (Google Authenticator / TOTP)
- Botão modo random no catálogo
- Notas de mídia / avaliação no perfil

### Corrigido

- Links e Top 5 do perfil
- Escala de cor da compatibilidade

## [1.1.0] — 2026-12-04 / 2026-12-05

### Adicionado

- Botão voltar e filtro “sem minha nota”
- Preview de playlist (Deezer) nos álbuns

## [1.0.0] — 2026-12-02

MVP em produção: catálogo dos padrinhos.

### Adicionado

- Catálogo de álbuns com nota do podcast (planilha) e média dos padrinhos
- Votação (1 voto por álbum, editável)
- Sync / enrich de capas e metadados
- Comentários / discussão
- Filtros e blocos de ranking (ano, gênero)
- Batalhas entre álbuns
- Multi-gênero por álbum
- Admin de sync e capas

### Corrigido

- Refetch, scroll de loading, match de capas, cores do card, cache-control, títulos

[1.11.0]: https://padrinhoscmm.com.br/
[1.10.0]: https://padrinhoscmm.com.br/
[1.9.1]: https://padrinhoscmm.com.br/
[1.9.0]: https://padrinhoscmm.com.br/
[1.8.0]: https://padrinhoscmm.com.br/
[1.7.0]: https://padrinhoscmm.com.br/
[1.6.0]: https://padrinhoscmm.com.br/
[1.5.0]: https://padrinhoscmm.com.br/
[1.4.0]: https://padrinhoscmm.com.br/
[1.3.0]: https://padrinhoscmm.com.br/
[1.2.0]: https://padrinhoscmm.com.br/
[1.1.0]: https://padrinhoscmm.com.br/
[1.0.0]: https://padrinhoscmm.com.br/
