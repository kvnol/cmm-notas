import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { carregarSugestoesOnboarding } from "@/lib/onboarding-pool";
import { CACHE_CONTROL_PERSONALIZADO } from "@/lib/votos";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login.", pronto: false, sugestoes: [] },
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

    const url = new URL(req.url);
    const exceto = (url.searchParams.get("exceto") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const qtd = Math.min(
      12,
      Math.max(1, Number(url.searchParams.get("qtd") ?? 6) || 6)
    );

    const data = await carregarSugestoesOnboarding(session.sub, {
      excetoSlugs: exceto,
      limite: 40,
    });

    return NextResponse.json(
      {
        n_notas: data.nNotas,
        faltam: data.faltam,
        pronto: data.pronto,
        sugestoes: data.sugestoes.slice(0, qtd),
      },
      { headers: { "Cache-Control": CACHE_CONTROL_PERSONALIZADO } }
    );
  } catch (e) {
    console.error("[onboarding/sugestoes]", e);
    return NextResponse.json(
      { erro: "Falha ao carregar sugestões." },
      { status: 500 }
    );
  }
}
