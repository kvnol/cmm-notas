import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import {
  colunaComentarioFixadoAusente,
  podeFixarNoAlvo,
} from "@/lib/comentarios";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { comentarioFixarSchema } from "@/lib/validators";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para fixar comentários." },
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
    const parsed = comentarioFixarSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: atual, error: buscaErro } = await supabase
      .from("comentarios")
      .select("id, parent_id, album_id, perfil_id, batalha_id, fixado_em")
      .eq("id", params.id)
      .maybeSingle();

    if (buscaErro && colunaComentarioFixadoAusente(buscaErro)) {
      return NextResponse.json(
        {
          erro:
            "Rode supabase/migrate-comentarios-fixar.sql no banco para fixar comentários.",
        },
        { status: 503 }
      );
    }

    if (!atual) {
      return NextResponse.json(
        { erro: "Comentário não encontrado." },
        { status: 404 }
      );
    }

    if (atual.parent_id) {
      return NextResponse.json(
        { erro: "Só é possível fixar comentários principais do mural." },
        { status: 400 }
      );
    }

    let campo: "album_id" | "perfil_id" | "batalha_id" | null = null;
    let alvoId: string | null = null;
    if (atual.album_id) {
      campo = "album_id";
      alvoId = atual.album_id;
    } else if (atual.perfil_id) {
      campo = "perfil_id";
      alvoId = atual.perfil_id;
    } else if (atual.batalha_id) {
      campo = "batalha_id";
      alvoId = atual.batalha_id;
    }

    if (!campo || !alvoId) {
      return NextResponse.json(
        { erro: "Comentário sem mural associado." },
        { status: 400 }
      );
    }

    const autorizado = await podeFixarNoAlvo({
      campo,
      alvoId,
      sessionSub: session.sub,
    });
    if (!autorizado) {
      const mensagem =
        campo === "perfil_id"
          ? "Só o dono do perfil pode fixar no mural."
          : "Só editores e admins podem fixar neste mural.";
      return NextResponse.json({ erro: mensagem }, { status: 403 });
    }

    const fixadoEm = parsed.data.fixado ? new Date().toISOString() : null;
    const { data, error } = await supabase
      .from("comentarios")
      .update({ fixado_em: fixadoEm })
      .eq("id", params.id)
      .select("id, fixado_em")
      .single();

    if (error || !data) {
      console.error(error);
      if (colunaComentarioFixadoAusente(error)) {
        return NextResponse.json(
          {
            erro:
              "Rode supabase/migrate-comentarios-fixar.sql no banco para fixar comentários.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível atualizar o fixar." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "comentario",
      acao: parsed.data.fixado ? "comentario.fixar" : "comentario.desafixar",
      resultado: "sucesso",
      detalhe: parsed.data.fixado
        ? "Comentário fixado no mural"
        : "Comentário desafixado do mural",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "comentario", id: params.id },
      meta: { mural: campo, alvo_id: alvoId },
    });

    return NextResponse.json({
      ok: true,
      comentario: {
        id: data.id,
        fixado: Boolean(data.fixado_em),
        fixado_em: data.fixado_em,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao fixar comentário." },
      { status: 500 }
    );
  }
}
