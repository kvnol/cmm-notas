import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { registrarPresenca } from "@/lib/presenca";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { erro: "Não autenticado." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  if (!supabaseConfigured()) {
    return NextResponse.json(
      { erro: "Supabase não configurado." },
      { status: 503 }
    );
  }
  try {
    await registrarPresenca(session.sub);
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Não foi possível registrar presença." },
      { status: 500 }
    );
  }
}
