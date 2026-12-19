import { NextResponse } from "next/server";
import { verificarCron } from "@/lib/auth";
import { purgarContasExcluidas } from "@/lib/excluir-conta";
import { invalidarRanking } from "@/lib/ranking-cache";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    if (!verificarCron(req)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const resultado = await purgarContasExcluidas();
    if (resultado.removidos > 0) invalidarRanking();
    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        erro:
          e instanceof Error
            ? e.message
            : "Erro no cron de exclusão de contas.",
      },
      { status: 500 }
    );
  }
}
