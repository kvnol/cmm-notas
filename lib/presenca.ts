import { cortePresencaIso } from "@/lib/presenca-shared";
import { getSupabase } from "@/lib/supabase";

export { PRESENCA_ONLINE_MS, cortePresencaIso } from "@/lib/presenca-shared";

export type PresencaItem = {
  id: string;
  presenca_em: string;
};

export async function registrarPresenca(padrinhoId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from("padrinhos")
    .update({ presenca_em: new Date().toISOString() })
    .eq("id", padrinhoId)
    .eq("ativo", true);
  if (error) throw error;
}

export async function listarPresencasOnline(): Promise<PresencaItem[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .select("id, presenca_em")
    .eq("ativo", true)
    .gte("presenca_em", cortePresencaIso())
    .not("presenca_em", "is", null);
  if (error) throw error;
  return (data ?? [])
    .filter((r): r is { id: string; presenca_em: string } =>
      Boolean(r.id && r.presenca_em)
    )
    .map((r) => ({ id: r.id, presenca_em: r.presenca_em }));
}

export async function listarIdsOnline(): Promise<string[]> {
  const itens = await listarPresencasOnline();
  return itens.map((i) => i.id);
}
