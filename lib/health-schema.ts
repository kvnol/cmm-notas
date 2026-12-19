import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const HEALTH_CHECKS: {
  id: string;
  tabela: string;
  colunas: string;
}[] = [
  { id: "albuns", tabela: "albuns", colunas: "id, slug, nota_podcast, generos" },
  {
    id: "padrinhos",
    tabela: "padrinhos",
    colunas: "id, telefone, papel, eh_caster, presenca_em, sessao_jti",
  },
  {
    id: "votos",
    tabela: "votos",
    colunas: "id, via_reco, reco_exibido_em, reco_posicao",
  },
  {
    id: "album_notas_casters",
    tabela: "album_notas_casters",
    colunas: "id, origem, confirmado_em, trecho_inicio_seg",
  },
  { id: "notificacoes", tabela: "notificacoes", colunas: "id, tipo" },
  { id: "reco_sem_interesse", tabela: "reco_sem_interesse", colunas: "padrinho_id" },
  { id: "comentarios", tabela: "comentarios", colunas: "id, client_id, batalha_id" },
  { id: "schema_migrations", tabela: "schema_migrations", colunas: "id" },
  { id: "login_rate_limit", tabela: "login_rate_limit", colunas: "chave" },
];

export async function checarSchemaSaude(): Promise<{
  ok: boolean;
  checks: { id: string; ok: boolean; erro?: string }[];
}> {
  if (!supabaseConfigured()) {
    return {
      ok: false,
      checks: [{ id: "supabase", ok: false, erro: "não configurado" }],
    };
  }
  const supabase = getSupabase();
  const checks: { id: string; ok: boolean; erro?: string }[] = [];

  for (const c of HEALTH_CHECKS) {
    const { error } = await supabase.from(c.tabela).select(c.colunas).limit(1);
    if (error) {
      checks.push({
        id: c.id,
        ok: false,
        erro: error.message ?? "erro",
      });
    } else {
      checks.push({ id: c.id, ok: true });
    }
  }

  return { ok: checks.every((x) => x.ok), checks };
}
