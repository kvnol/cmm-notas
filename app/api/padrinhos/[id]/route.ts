import { NextResponse } from "next/server";
import { carregarPerfilPublico } from "@/lib/padrinhos-perfil";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }
    const perfil = await carregarPerfilPublico(params.id);
    if (!perfil) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }
    return NextResponse.json(perfil);
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao carregar perfil." },
      { status: 500 }
    );
  }
}
