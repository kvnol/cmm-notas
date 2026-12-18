import { getSupabase } from "@/lib/supabase";

/** Sem heartbeat neste intervalo → offline. */
export const PRESENCA_ONLINE_MS = 3 * 60 * 1000;

export function cortePresencaIso(agora = Date.now()): string {
  return new Date(agora - PRESENCA_ONLINE_MS).toISOString();
}

export async function registrarPresenca(padrinhoId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("padrinhos")
    .update({ presenca_em: new Date().toISOString() })
    .eq("id", padrinhoId)
    .eq("ativo", true);
  if (error) throw error;
}

export async function listarIdsOnline(): Promise<string[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .select("id")
    .eq("ativo", true)
    .gte("presenca_em", cortePresencaIso());
  if (error) throw error;
  return (data ?? []).map((r) => r.id as string);
}
