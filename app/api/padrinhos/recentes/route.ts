import { NextResponse } from "next/server";
import { listarUltimosPadrinhosNota } from "@/lib/padrinhos-perfil";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({ padrinhos: [] });
    }
    const padrinhos = await listarUltimosPadrinhosNota();
    return NextResponse.json({ padrinhos });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao listar padrinhos recentes." },
      { status: 500 }
    );
  }
}
