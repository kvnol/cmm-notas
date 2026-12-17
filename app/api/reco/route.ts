import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { carregarListaReco } from "@/lib/reco-camada1";
import { CACHE_CONTROL_PERSONALIZADO } from "@/lib/votos";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login.", elegivel: false, itens: [] },
        {
          status: 401,
          headers: { "Cache-Control": CACHE_CONTROL_PERSONALIZADO },
        }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const lista = await carregarListaReco(session.sub);
    return NextResponse.json(lista, {
      headers: { "Cache-Control": CACHE_CONTROL_PERSONALIZADO },
    });
  } catch (e) {
    console.error("[reco]", e);
    return NextResponse.json(
      { erro: "Falha ao carregar recomendações." },
      { status: 500 }
    );
  }
}
