# Pendências — retomada

Atualizado 2026-12-17. Meta reco: atribuição banco desde deploy **1.25.31**. **30/12** e **13/01** = saúde/intermediário; **leitura formal = deploy + 28 dias**.

## Fechado (não refazer)

- Compatibilidade; camada 2 / gênero adiados.
- Você vs. Podcast + Bem avaliados + atribuição 14d client (`1.25.26`–`1.25.28`).
- **Onboarding 0→8** (`1.25.29`): home + próximo disco + eventos; zeros conferidos em `docs/onboarding-zeros.md`.
- **Atribuição no voto** (`1.25.31`): `via_reco` / `reco_exibido_em` / `reco_posicao`; GA com `faixa_notas` em vs-podcast/onboarding.

## Pendente

1. **Aplicar** `supabase/migrate-votos-via-reco.sql` em produção (se ainda não).
2. **Smoke** (conta teste/staff; depois apagar votos ou listar `padrinho_id` excluído no CHANGELOG): 3d / 20d (editar `at` no localStorage) / nunca / editar marca / timestamp futuro; conta nova 1º voto; DebugView `faixa_notas`.
3. **Revisão Claude de copy/UX** — prints (home ≥8/&lt;8, vs-podcast, pós-voto).
4. **30/12** saúde; **13/01** intermediário; **leitura formal = Ready+28d** (provável **14/01** se Ready em 17/12).
5. Após Ready: anotar data/hora **com fuso** no CHANGELOG `[1.25.31]` Medição.

## Público onboarding (zeros)

5 contas reais com 0 notas (+ Rômulo Metal admin, fora do denominador). Ver `docs/onboarding-zeros.md`.
