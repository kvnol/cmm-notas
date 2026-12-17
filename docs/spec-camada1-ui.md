# Spec UI — Você vs. Podcast + Bem avaliados

Atualizado 2026-12-16 (atribuição localStorage, random=exibição, concordância |Δ|≤1, copy/diversidade).
Meta de produto: CHANGELOG `[1.25.25]` + lançamento `[1.25.27]`.
Onboarding 0→8: `docs/spec-onboarding-0-5.md`.

---

## 1. Você vs. Podcast

### Quem vê
- Logado com **≥8 notas**: conteúdo completo.
- Logado com **<8 notas**: estado “Poucos dados”.
- Deslogado: CTA de entrar (sem calcular).

### Onde
- Rota dedicada `/voce-vs-podcast` + nav para logados.

### Conteúdo (≥8 notas)

| Bloco | Conteúdo |
|---|---|
| Resumo | **Afinidade de notas com o podcast** = `P = 1 − MAE/10` em %. MAE como detalhe. |
| Concordam | Até **5** com `|Δ| ≤ 1`. Empate: mais votos. Menos de 5 se não houver. **Excluir** slugs que já estão em discordam. |
| Discordam | Até **3** com `|Δ| ≥ 1,5`. Direção: “você deu 9, o podcast deu 5”. Empate: votos. |
| Loader | Votos paginados por `padrinho_id` (PostgREST ~1000); `nota_podcast` / `qtd_votos` no join. |

### Estado <8
- “Poucos dados — faltam **N** notas para ver sua afinidade com o podcast” + barra `atual/8`.

### Eventos
`vs_podcast_vista` / `vs_podcast_album_click` — sem ID do padrinho.

---

## 2. Bem avaliados pela galera

### Quem vê
- Logado **≥8** com candidatos; <8 e deslogado: não mostra.

### Onde
- Home, **carrossel horizontal** de altura baixa (não empurra o catálogo com grid alto).

### Algoritmo
1. Candidatos: ativos, sem voto do user, sem `reco_sem_interesse`, `qtd_votos ≥ 5`.
2. Ordenação: média suavizada (m=5) → média global.
3. **Pool Random:** top **30** por score (sem diversidade).
4. **Lista exibida (~12):** diversidade — percentil **30–70 de `qtd_votos` entre os elegíveis**; alvo **2–3** mids; se o pool mid for menor, fica com o que houver; mids substituem os últimos hits e a lista é **reordenada por score** (ordem estrita da média não é garantida).

### Por item
- Podcast e **galera** no formato do catálogo (`toFixed(1)` + nº de votos). Score suavizado só ordena, não é o número exibido.
- Predição (`user + viés + podcast`, mesma função do LOO, clamp 0–10):
  - **8–15 notas:** inteiro (`~8`);
  - **16+:** meio ponto (`~8,5`);
  - só se houver `nota_podcast`; visual ≠ nota real.
- Ações: abrir · **Sortear um da lista** · Não quero este (+ **Desfazer** imediato).

### Sortear um da lista
- Uniforme no top 30 por score. **Não** confundir com o Random global da home / onboarding.
- Conta como **exibição** para atribuição (`origem=random`) e dispara `reco_exibida` (1×/álbum/sessão) + `reco_random` + `reco_clicada`.

### Sem interesse
- Motivos: `ja_ouvi` · `nao_curto_estilo` · `outro` · `nenhum`.
- `ja_ouvi` → CTA votar. Persistência server-side; `padrinho_id` só da sessão.
- Após dismiss: **Desfazer** (DELETE da própria linha).

### Textos
- Título: **Bem avaliados pela galera**
- Sub: “Álbuns bem notados que você ainda não avaliou · inclui alguns de volume médio”
- Botão: **Sortear um da lista**

### Atribuição 14d (crítico para a meta)

| Onde | O quê |
|---|---|
| **localStorage** (`cmm_reco_exibida_v2`) | `slug → { posicao, origem, tem_nota_podcast, via_clique?, at }` por aparelho; limpo após voto ok |
| **Banco** (`votos.via_reco`, `reco_exibido_em`, `reco_posicao`) | Marca na **1ª** nota do álbum; servidor valida ≤14d / não futuro; edição não sobrescreve; colunas **não** expostas nas APIs públicas |
| GA4 | Funil agregado (`reco_avaliada_14d`); sem ID do padrinho; **não** é a fonte da meta de distintos |
| 1× GA por sessão | `sessionStorage` marca slugs já enviados como `reco_exibida` |

- Conta exibição: viewport do card **ou** `reco_random` / sorteio.
- Meta ≥10 padrinhos distintos: `count(distinct padrinho_id) where via_reco is not null` nas **4 semanas após** o deploy Ready da atribuição server-side (não desde 16/12; 13/01 = intermediário).
- Clique→nota: GA `reco_clicada` ÷ notas com `via_reco` (ou GA `reco_avaliada_14d` como apoio).
- Contrafactual: notas/semana por padrinho ativo 4 semanas antes do lançamento vs depois (`votos.criado_em`).

### Eventos GA4

| Evento | Params |
|---|---|
| `reco_exibida` | `item_id`, `posicao`, `origem` (`galera`\|`random`), `tem_nota_podcast`, `faixa_notas` (`8-15`\|`16-40`\|`40+`) — **não** `n_notas` exato |
| `reco_clicada` | idem |
| `reco_random` | `item_id`, `posicao` |
| `reco_dismiss` | `item_id`, `posicao`, `motivo` |
| `reco_avaliada_14d` | + `nota`, `dias_desde_exibicao`, `via_clique_reco`, `via_voto` (`reco`\|`catalogo`) |
| `vs_podcast_vista` / `onboarding_*` marcos | `faixa_notas` (não contagem exata) |

---

## 3. Fora de escopo
- Camada 2; feed; listas “discordo do podcast”; mudar pesos de compatibilidade.
- Onboarding: `docs/spec-onboarding-0-5.md`.
