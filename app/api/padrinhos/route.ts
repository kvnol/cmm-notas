import { NextResponse } from "next/server";
import { listarPadrinhosPublicos } from "@/lib/padrinhos-perfil";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({ padrinhos: [] });
    }
    const padrinhos = await listarPadrinhosPublicos();
    return NextResponse.json({ padrinhos });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao listar padrinhos." },
      { status: 500 }
    );
  }
}
