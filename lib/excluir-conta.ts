import { DIAS_GRACE_EXCLUSAO } from "@/lib/excluir-conta-shared";
import { getSupabase } from "@/lib/supabase";

export { DIAS_GRACE_EXCLUSAO };

export function colunaExclusaoAusente(
  err: { message?: string; code?: string } | null
): boolean {
  const msg = err?.message ?? "";
  return /exclusao_solicitada_em/i.test(msg) || err?.code === "PGRST204";
}

export function exclusaoEmAndamento(p: {
  ativo?: boolean | null;
  exclusao_solicitada_em?: string | null;
}): boolean {
  return Boolean(!p.ativo && p.exclusao_solicitada_em);
}

/** Data em que a exclusão definitiva ocorre (solicitação + 7 dias). */
export function dataExclusaoDefinitiva(solicitadaEm: string): Date {
  const d = new Date(solicitadaEm);
  d.setUTCDate(d.getUTCDate() + DIAS_GRACE_EXCLUSAO);
  return d;
}

export function diasRestantesExclusao(solicitadaEm: string, agora = new Date()): number {
  const fim = dataExclusaoDefinitiva(solicitadaEm).getTime();
  const ms = fim - agora.getTime();
  if (ms <= 0) return 0;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

/**
 * Reativa conta que está no período de graça da exclusão.
 * Contas desativadas pelo admin (sem exclusao_solicitada_em) não são tocadas.
 */
export async function reativarContaSeExclusaoPendente(
  padrinhoId: string
): Promise<{ reativada: boolean }> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .update({
      ativo: true,
      exclusao_solicitada_em: null,
    })
    .eq("id", padrinhoId)
    .not("exclusao_solicitada_em", "is", null)
    .select("id")
    .maybeSingle();

  if (error) {
    if (colunaExclusaoAusente(error)) return { reativada: false };
    console.error(error);
    return { reativada: false };
  }
  return { reativada: Boolean(data?.id) };
}

export async function solicitarExclusaoConta(
  padrinhoId: string
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const supabase = getSupabase();
  const agora = new Date().toISOString();
  const { error } = await supabase
    .from("padrinhos")
    .update({
      ativo: false,
      exclusao_solicitada_em: agora,
    })
    .eq("id", padrinhoId);

  if (error) {
    if (colunaExclusaoAusente(error)) {
      return {
        ok: false,
        erro: "Rode supabase/migrate-excluir-conta.sql no banco.",
      };
    }
    console.error(error);
    return { ok: false, erro: "Não foi possível solicitar a exclusão." };
  }
  return { ok: true };
}

/**
 * Remove definitivamente contas com exclusão solicitada há ≥ 7 dias.
 * Cascata: votos, comentários, reações, notas de top, votos de batalha.
 * Batalhas criadas por ele ficam com criador_id null.
 */
export async function purgarContasExcluidas(): Promise<{
  removidos: number;
  ids: string[];
  erros: string[];
}> {
  const supabase = getSupabase();
  const limite = new Date();
  limite.setUTCDate(limite.getUTCDate() - DIAS_GRACE_EXCLUSAO);

  const { data, error } = await supabase
    .from("padrinhos")
    .select("id")
    .not("exclusao_solicitada_em", "is", null)
    .lte("exclusao_solicitada_em", limite.toISOString())
    .eq("ativo", false);

  if (error) {
    if (colunaExclusaoAusente(error)) {
      return { removidos: 0, ids: [], erros: [] };
    }
    console.error(error);
    return {
      removidos: 0,
      ids: [],
      erros: [error.message ?? "Erro ao listar exclusões"],
    };
  }

  const ids = (data ?? []).map((r) => r.id as string);
  const erros: string[] = [];
  let removidos = 0;

  for (const id of ids) {
    // Garante criador null antes do delete (FK set null também cobre)
    await supabase
      .from("batalhas")
      .update({ criador_id: null })
      .eq("criador_id", id);

    await supabase
      .from("acoes_log")
      .update({ ator_id: null, ator_nome: null })
      .eq("ator_id", id);
    await supabase
      .from("acoes_log")
      .update({ alvo_id: null, alvo_rotulo: null })
      .eq("alvo_tipo", "padrinho")
      .eq("alvo_id", id);

    const del = await supabase.from("padrinhos").delete().eq("id", id);
    if (del.error) {
      erros.push(`${id}: ${del.error.message}`);
      continue;
    }
    removidos += 1;
  }

  return { removidos, ids: ids.slice(0, removidos), erros };
}
