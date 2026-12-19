import {
  FACETAS_VAZIAS,
  montarFacetasCatalogo,
  type FacetasCatalogo,
  type LinhaFacetaCatalogo,
} from "@/lib/catalogo-facetas";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

function colunaAusente(err: { message?: string } | null): boolean {
  const msg = err?.message ?? "";
  return /column .* does not exist/i.test(msg) || /generos/i.test(msg);
}

export async function listarFacetasCatalogo(): Promise<FacetasCatalogo> {
  if (!supabaseConfigured()) return FACETAS_VAZIAS;
  try {
    const supabase = getSupabase();
    const comGeneros = await supabase
      .from("albuns")
      .select("banda, ano, genero, generos")
      .eq("ativo", true);
    if (!comGeneros.error) {
      return montarFacetasCatalogo(
        (comGeneros.data ?? []) as LinhaFacetaCatalogo[]
      );
    }
    if (!colunaAusente(comGeneros.error)) {
      console.error(comGeneros.error);
    }

    const semGeneros = await supabase
      .from("albuns")
      .select("banda, ano, genero")
      .eq("ativo", true);
    if (semGeneros.error) {
      console.error(semGeneros.error);
      return FACETAS_VAZIAS;
    }
    return montarFacetasCatalogo(
      (semGeneros.data ?? []) as LinhaFacetaCatalogo[]
    );
  } catch (e) {
    console.error(e);
    return FACETAS_VAZIAS;
  }
}
