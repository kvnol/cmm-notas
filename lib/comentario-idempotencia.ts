import { getSupabase } from "@/lib/supabase";

export async function comentarioPorClientId(
  padrinhoId: string,
  clientId: string | null | undefined
): Promise<Record<string, unknown> | null> {
  if (!clientId) return null;
  const { data, error } = await getSupabase()
    .from("comentarios")
    .select(
      "id, album_id, perfil_id, batalha_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado"
    )
    .eq("padrinho_id", padrinhoId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (error) {
    if (/client_id/i.test(error.message ?? "")) return null;
    console.error(error);
    return null;
  }
  return (data as Record<string, unknown> | null) ?? null;
}
