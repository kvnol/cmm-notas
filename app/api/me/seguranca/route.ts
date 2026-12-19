import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { carregarStatusSeguranca } from "@/lib/seguranca";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { autenticado: false },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  if (!supabaseConfigured()) {
    return NextResponse.json(
      { erro: "Supabase não configurado." },
      { status: 503 }
    );
  }
  const status = await carregarStatusSeguranca(session.sub);
  return NextResponse.json(
    { autenticado: true, ...status },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
