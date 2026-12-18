import { NextResponse } from "next/server";
import { listarPresencasOnline, PRESENCA_ONLINE_MS } from "@/lib/presenca";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  if (!supabaseConfigured()) {
    return NextResponse.json({
      ids: [] as string[],
      itens: [] as { id: string; presenca_em: string }[],
      online_ms: PRESENCA_ONLINE_MS,
    });
  }
  try {
    const itens = await listarPresencasOnline();
    return NextResponse.json(
      {
        ids: itens.map((i) => i.id),
        itens,
        online_ms: PRESENCA_ONLINE_MS,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        ids: [] as string[],
        itens: [] as { id: string; presenca_em: string }[],
        online_ms: PRESENCA_ONLINE_MS,
      },
      { status: 500 }
    );
  }
}
