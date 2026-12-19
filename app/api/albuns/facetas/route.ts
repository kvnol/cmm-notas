import { NextResponse } from "next/server";
import { FACETAS_VAZIAS } from "@/lib/catalogo-facetas";
import { listarFacetasCatalogo } from "@/lib/catalogo-facetas-db";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(FACETAS_VAZIAS);
    }
    const facetas = await listarFacetasCatalogo();
    return NextResponse.json(facetas, {
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao listar filtros do catálogo." },
      { status: 500 }
    );
  }
}
