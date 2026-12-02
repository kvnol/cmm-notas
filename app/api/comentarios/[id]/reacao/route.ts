import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { comentarioReacaoSchema } from "@/lib/validators";

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para reagir." },
        { status: 401 }
      );
    }

    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = comentarioReacaoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: "Reação inválida." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: comentario } = await supabase
      .from("comentarios")
      .select("id")
      .eq("id", params.id)
      .maybeSingle();

    if (!comentario) {
      return NextResponse.json(
        { erro: "Comentário não encontrado." },
        { status: 404 }
      );
    }

    // 0 = remove reação
    if (parsed.data.valor === 0) {
      await supabase
        .from("comentario_reacoes")
        .delete()
        .eq("comentario_id", params.id)
        .eq("padrinho_id", session.sub);
    } else {
      const { error } = await supabase.from("comentario_reacoes").upsert(
        {
          comentario_id: params.id,
          padrinho_id: session.sub,
          valor: parsed.data.valor,
        },
        { onConflict: "comentario_id,padrinho_id" }
      );
      if (error) {
        console.error(error);
        return NextResponse.json(
          { erro: "Não foi possível salvar a reação." },
          { status: 500 }
        );
      }
    }

    const { data: reacoes } = await supabase
      .from("comentario_reacoes")
      .select("valor")
      .eq("comentario_id", params.id);

    let likes = 0;
    let dislikes = 0;
    for (const r of reacoes ?? []) {
      if (r.valor === 1) likes += 1;
      else if (r.valor === -1) dislikes += 1;
    }

    return NextResponse.json({
      ok: true,
      likes,
      dislikes,
      meu_voto: parsed.data.valor === 0 ? null : parsed.data.valor,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao reagir." },
      { status: 500 }
    );
  }
}
