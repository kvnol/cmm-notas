# Pendências — retomada (após sprint 2026-12-16)

Atualizado na noite de 16/12. Meta da reco: checkpoint **30/12**, leitura **13/01/2027**.

## Já fechado nesta sprint (não refazer)

- Compatibilidade v1.25.x + testes; PDF domínio padrinhoscmm.com.br.
- Camada 2 adiada (critério pré-fixado + gatilho no JSON LOO); gênero fora.
- Você vs. Podcast (`1.25.26`+) e Bem avaliados (`1.25.27`+); migration `reco_sem_interesse` aplicada.
- **1.25.28 (antes do checkpoint):** atribuição em `localStorage` 14d; `reco_random` = exibição; leitura como **piso** no CHANGELOG; concordância `|Δ|≤1`; “Sortear um da lista”; diversidade documentada; previsão inteira 8–15; galera como catálogo; `faixa_notas`; Desfazer dismiss; carrossel.
- Spec onboarding 0→8 reescrito: `docs/spec-onboarding-0-5.md` (Claude ainda não revisou).

## Pendente (prioridade)

1. **Smoke em produção** (ainda sem registro de que foi feito): dismiss + reload + linha no Supabase; CTA `ja_ouvi`; GA4 DebugView (`reco_exibida` viewport 1×/sessão, `reco_clicada` com `posicao`/`origem`/`tem_nota_podcast`/`faixa_notas`, sem ID); voto via catálogo → `reco_avaliada_14d` com `via_voto=catalogo`; 7 notas / deslogado sem seção.
2. **Revisar** `docs/spec-onboarding-0-5.md` (cole/leia a versão atual antes de codar).
3. **Listar os ~6 zeros** (ativo / staff / teste) antes do onboarding.
4. **Implementar onboarding 0→8** conforme spec (após 2 e 3).
5. **30/12:** só saúde dos eventos (sem veredito). **13/01:** leitura formal da meta (piso de atribuição).

## Ordem sugerida amanhã

Smoke → revisão do spec onboarding + lista dos zeros → código do onboarding.
