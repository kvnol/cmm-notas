# Spec — Onboarding 0→8 notas

Atualizado 2026-12-16 (correções: gate único em 8, próximo disco, “não conheço”, eventos fixos).
Público: padrinhos com **&lt;8 notas** (hoje ~11 abaixo de 5; ~6 com zero — **conferir se são contas reais ativas**, não teste/staff/inativos). Meta da reco (camada 1) é separada.

Arquivo mantém o nome histórico `spec-onboarding-0-5.md`; o marco de produto é **8**.

---

## Objetivo

Levar o padrinho de **0–7 notas** até **8**, com atrito baixo, para desbloquear de verdade:

- afinidade de notas com o podcast (Você vs. Podcast completo);
- seção **Bem avaliados que você ainda não ouviu**.

Não forçar Top 5 nem “seguir 2” no caminho crítico. Top e seguir são opcionais; mesmo assim disparam eventos se ocorrerem.

---

## Quem vê o quê

| Notas | Home | Você vs. Podcast | Bem avaliados | Onboarding |
|---|---|---|---|---|
| 0–7 | catálogo + **faixa/card de ativação** (barra `atual/8`) | “Poucos dados — faltam N” (N = 8 − atual) | oculto | ativo |
| ≥8 | catálogo + Bem avaliados | completo | ativo | encerrado |
| Deslogado | catálogo | CTA entrar | oculto | — |

**Uma só barra, meta 8.** Copy da faixa:

> **Com 8 notas você vê sua afinidade com o podcast e discos que combinam com você.**  
> Progresso: `atual / 8`.

Não prometer “desbloqueio de recomendações” em 5 — isso não existe no produto. Se um dia quiser um marco intermediário, rotular só como “metade do caminho” (4/8), sem promessa de feature.

---

## Princípios de UX

- Sem modal bloqueante; “pular” = ignorar o card / ir ao catálogo.
- Seguir = opcional, depois da 1ª nota, no máximo 1 nudge/semana.
- Cada voto no fluxo onboarding termina em **sucesso + próximo disco** (não só “volta à home”).

---

## Escolha do álbum sugerido

Objetivo: disco que o padrinho **provavelmente já ouviu** (para poder notar) e que **sobreponha** com outros (compatibilidade depois).

### Ordem de fontes (primeira sugestão e “mostrar outro”)

1. **Muito votados** entre ativos com capa e `nota_podcast` (ex.: top por `qtd_votos`, desempate episódio recente) — **preferência padrão**.
2. Mix de volume médio (percentil ~30–70 de votos), para não esgotar só hits.
3. Só então episódios muito recentes com poucos votos (última opção).

**Regra combinada** para o pool de sugestões (próximo disco / “mostrar outro”):

- ~**2/3** muito avaliados;
- ~**1/3** volume médio;
- excluir já notados e já recusados com “Não conheço” **nesta sessão** (e, se persistido, na conta).

### Card (0 notas ou faixa)

- Capa, banda, álbum, “podcast X · galera Y” (sem previsão pessoal).
- CTA principal: **Dar minha nota** → `/album/[slug]?onboarding=1`.
- CTA secundário: **Não conheço, mostrar outro** → troca o card (mesmo pool); evento `onboarding_album_skip`.
- Linha opcional: **Avalie um disco que você conhece** → foco na busca do catálogo (`?busca=` ou scroll/focus no input).

“Últimos padrinhos a darem nota” permanece como prova social; não substitui o card.

---

## Gatilho de reaparecimento (não é “login”)

PWA mantém sessão por semanas. O card de **0 notas** reaparece na:

- **primeira visita à home de cada sessão de navegação**, ou  
- no máximo **a cada 24h** se a sessão for longa,

enquanto `n_notas === 0` e o usuário não tiver dispensado o card naquele período (dispensa só esconde o destaque; a faixa `0/8` pode permanecer discreta).

---

## Fluxo

### A) Pós-cadastro / zero notas

| Passo | O quê | Evento |
|---|---|---|
| 1 | Home com card do álbum sugerido (popular) | `onboarding_start` + `onboarding_album_sugerido` |
| 2a | Tap **Dar minha nota** | `onboarding_album_click` |
| 2b | Tap **Não conheço, mostrar outro** | `onboarding_album_skip` → novo card |
| 3 | Página do álbum (`?onboarding=1`) + salvar voto | `vote` + `onboarding_primeira_nota` (só 0→1) |
| 4 | **Estado pós-voto** (ver abaixo) | — |

### B) Notas 1–7 — “próximo disco”

Depois de **cada** voto salvo com `?onboarding=1` (ou vindos da faixa de ativação):

1. Toast/estado de sucesso na página do álbum (ou sheet leve):  
   **“Nota salva! Faltam N. Que tal este?”**
2. Mostrar **1 ou 2** sugestões do pool (regra 2/3 + 1/3), sem os já notados / “não conheço”.
3. Ações: abrir sugestão (continua com `?onboarding=1`) · **Não conheço** · **Ir ao catálogo**.
4. Ao cruzar **8**: mensagem curta + link para Você vs. Podcast e para a home (Bem avaliados). Evento `onboarding_8_notas`.

Sem `?onboarding=1` (voto “solto” no catálogo): não obrigar o sheet; a faixa na home atualiza o progresso.

### C) Página do álbum com `?onboarding=1`

| Momento | UI |
|---|---|
| Antes do voto | VoteControl em destaque; link “outro disco” / busca. |
| Depois de salvar | Bloco **próximo disco** (1–2 cards) + “Faltam N para 8”; se N=0, CTA Você vs. Podcast + home. |
| Remover voto | Some o bloco de sucesso; volta ao estado anterior. |

---

## Seguir (opcional)

- Depois de ≥1 nota; origem preferencial: **padrinhos parecidos** (Top compatíveis).
- Eventos: `seguir_click` / `seguir_sucesso` com `origem` (`parecidos` \| `perfil` \| `outro`).
- Nudge “seguir 2”: no máximo 1×/semana, nunca bloqueante.

## Top 5

Não faz parte do caminho 0→8. Se o padrinho completar o Top (banda/álbum/música conforme regra do produto), disparar **`onboarding_top5_ok`** mesmo assim.

---

## Eventos GA4 (nomes fixos; sem ID do padrinho)

| Evento | Quando | Params |
|---|---|---|
| `onboarding_start` | **Primeira vez** que a faixa ou o card de ativação aparece para aquele padrinho (cobre já cadastrados). Uma vez. | `faixa_notas` (`0-7`…) |
| `onboarding_album_sugerido` | Card de sugestão exibido | `item_id`, `motivo_pool` (`popular` \| `medio` \| `recente`) |
| `onboarding_album_click` | Tap em “Dar minha nota” / card | `item_id` |
| `onboarding_album_skip` | “Não conheço, mostrar outro” | `item_id` |
| `onboarding_primeira_nota` | 0→1 voto salvo | `item_id` |
| `onboarding_5_notas` | Cruzou 5 notas (marco intermediário, sem feature) | `faixa_notas` |
| `onboarding_8_notas` | Cruzou 8 notas (desbloqueio real) | `faixa_notas` |
| `onboarding_top5_ok` | Top 5 preenchido (fora do funil obrigatório) | — |
| `seguir_click` / `seguir_sucesso` | CTA seguir | `origem` |

`onboarding_start` **não** é “cadastro ok” nem “login” — é a primeira exposição da UI de ativação.

---

## Critério de sucesso (fixado antes dos dados)

Com base pequena, **reportar contagens**, não percentuais como veredito.

**Quem conta**

- Denominador A: padrinhos com `onboarding_start` e `faixa_notas = 0-7` no start (zeros atuais **após limpar teste/staff**; contagem exata não vai mais no GA).
- Denominador B: **novos cadastros por semana** (público real do onboarding daqui pra frente).

**Em 4 semanas** (alinhado à meta da reco: checkpoint saúde **30/12/2026**, leitura **13/01/2027**; estender se volume baixo):

| Meta | Contagem (sugestão fixada agora) |
|---|---|
| Primeira nota | ≥ **3** padrinhos com `onboarding_primeira_nota` (de A∪B no período) |
| Chegar a 5 | ≥ **2** com `onboarding_5_notas` |
| Chegar a 8 | ≥ **2** com `onboarding_8_notas` |

Também reportar, sem meta rígida: taxa de skip (`onboarding_album_skip` / sugestões), e quantos dos 6 zeros atuais são contas válidas.

---

## Conferência pré-implementação

1. Listar os ~6 padrinhos com 0 notas: ativo? staff? teste? telefone real?
2. Confirmar no produto a regra de “Top 5 completo” para `onboarding_top5_ok`.
3. Pool: query paginada de `albuns_com_stats` (evitar truncar em 1000).

---

## Fora de escopo

- Feed; forçar Top no cadastro; camada 2; mudar pesos de compatibilidade.
- Prometer qualquer feature em 5 notas.
