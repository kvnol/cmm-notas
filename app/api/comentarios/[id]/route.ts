import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { comentarioSchema } from "@/lib/validators";

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para editar." },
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
    const parsed = comentarioSchema.pick({ texto: true }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Texto inválido." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: atual } = await supabase
      .from("comentarios")
      .select("id, padrinho_id, sessao_jti")
      .eq("id", params.id)
      .maybeSingle();

    if (!atual) {
      return NextResponse.json(
        { erro: "Comentário não encontrado." },
        { status: 404 }
      );
    }

    if (atual.padrinho_id !== session.sub) {
      return NextResponse.json(
        { erro: "Você só pode editar o próprio comentário." },
        { status: 403 }
      );
    }

    // Só a mesma sessão JWT que criou o comentário pode editar
    if (atual.sessao_jti !== session.jti) {
      return NextResponse.json(
        {
          erro:
            "Esta sessão não pode mais editar o comentário. Faça um novo comentário se precisar.",
        },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("comentarios")
      .update({
        texto: parsed.data.texto.trim(),
        editado: true,
      })
      .eq("id", params.id)
      .select("id, texto, atualizado_em, editado")
      .single();

    if (error || !data) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível editar." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "comentario",
      acao: "comentario.editar",
      resultado: "sucesso",
      detalhe: "Comentário editado",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "comentario", id: params.id },
    });

    return NextResponse.json({ ok: true, comentario: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao editar." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para remover." },
        { status: 401 }
      );
    }

    const supabase = getSupabase();
    const { data: atual } = await supabase
      .from("comentarios")
      .select("id, padrinho_id, sessao_jti")
      .eq("id", params.id)
      .maybeSingle();

    if (!atual) {
      return NextResponse.json(
        { erro: "Comentário não encontrado." },
        { status: 404 }
      );
    }

    if (atual.padrinho_id !== session.sub) {
      return NextResponse.json(
        { erro: "Você só pode remover o próprio comentário." },
        { status: 403 }
      );
    }

    if (atual.sessao_jti !== session.jti) {
      return NextResponse.json(
        {
          erro:
            "Esta sessão não pode mais remover o comentário.",
        },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("comentarios")
      .delete()
      .eq("id", params.id);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível remover." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "comentario",
      acao: "comentario.remover",
      resultado: "sucesso",
      detalhe: "Comentário removido",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "comentario", id: params.id },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao remover." },
      { status: 500 }
    );
  }
}
