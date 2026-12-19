import { NextResponse } from "next/server";
import { carregarRankingCacheado } from "@/lib/ranking-cache";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PADRINHOS_VAZIO = {
  mais_notas: [],
  maiores_medias: [],
  menores_medias: [],
};

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({
        albuns: [],
        padrinhos: PADRINHOS_VAZIO,
        aviso: "Supabase não configurado.",
      });
    }

    const payload = await carregarRankingCacheado();
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno no ranking." },
      { status: 500 }
    );
  }
}
