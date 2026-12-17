import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { CACHE_CONTROL_PERSONALIZADO } from "@/lib/votos";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  album_id: z.string().uuid(),
  motivo: z
    .enum(["ja_ouvi", "nao_curto_estilo", "outro", "nenhum"])
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ erro: "Faça login." }, { status: 401 });
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
    }

    const motivo = parsed.data.motivo ?? null;
    const supabase = getSupabase();
    const { error } = await supabase.from("reco_sem_interesse").upsert(
      {
        padrinho_id: session.sub,
        album_id: parsed.data.album_id,
        motivo: motivo === "nenhum" ? null : motivo,
      },
      { onConflict: "padrinho_id,album_id" }
    );

    if (error) {
      console.error("[reco/sem-interesse]", error);
      return NextResponse.json(
        { erro: "Não foi possível salvar." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": CACHE_CONTROL_PERSONALIZADO } }
    );
  } catch (e) {
    console.error("[reco/sem-interesse]", e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

/** Desfazer dismiss — só a própria linha (padrinho_id da sessão). */
export async function DELETE(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ erro: "Faça login." }, { status: 401 });
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const parsed = z
      .object({ album_id: z.string().uuid() })
      .safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("reco_sem_interesse")
      .delete()
      .eq("padrinho_id", session.sub)
      .eq("album_id", parsed.data.album_id);

    if (error) {
      console.error("[reco/sem-interesse DELETE]", error);
      return NextResponse.json(
        { erro: "Não foi possível desfazer." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": CACHE_CONTROL_PERSONALIZADO } }
    );
  } catch (e) {
    console.error("[reco/sem-interesse DELETE]", e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
