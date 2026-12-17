# Pendências — retomada

Atualizado 2026-12-17. Meta reco: atribuição banco desde deploy **1.25.31**. **30/12** e **13/01** = saúde/intermediário; **leitura formal = deploy + 28 dias**.

## Fechado (não refazer)

- Compatibilidade; camada 2 / gênero adiados.
- Você vs. Podcast + Bem avaliados + atribuição 14d client (`1.25.26`–`1.25.28`).
- **Onboarding 0→8** (`1.25.29`): home + próximo disco + eventos; zeros conferidos em `docs/onboarding-zeros.md`.
- **Atribuição no voto** (`1.25.31`): `via_reco` / `reco_exibido_em` / `reco_posicao`; GA com `faixa_notas` em vs-podcast/onboarding.

## Pendente

1. **Aplicar** `supabase/migrate-votos-via-reco.sql` em produção (se ainda não).
2. **Smoke:** 1ª nota com exibição 3d (marca), 20d (sem marca), sem exibição (null), editar nota marcada (preserva), body malformado (nota ok sem marca); DebugView `faixa_notas`.
3. **Revisão Claude de copy/UX** — precisa de prints (home ≥8/&lt;8, vs-podcast, pós-voto).
4. Checkpoints: 30/12 e 13/01 (saúde); leitura formal em deploy+28d (SQL `via_reco` + GA).
5. Após Ready: anotar data/hora no CHANGELOG `[1.25.31]` Medição.

## Público onboarding (zeros)

5 contas reais com 0 notas (+ Rômulo Metal admin, fora do denominador). Ver `docs/onboarding-zeros.md`.
