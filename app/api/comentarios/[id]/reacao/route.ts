import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  colunaComentarioBatalhaAusente,
  colunaComentarioPerfilAusente,
} from "@/lib/comentarios";
import {
  criarNotificacao,
  textoCurtidaBatalha,
  textoCurtidaComentario,
  textoCurtidaMural,
} from "@/lib/notificacoes";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { comentarioReacaoSchema } from "@/lib/validators";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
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
    let comentarioConsulta = await supabase
      .from("comentarios")
      .select(
        "id, padrinho_id, perfil_id, batalha_id, albuns(slug, banda, album), batalhas(slug, titulo)"
      )
      .eq("id", params.id)
      .maybeSingle();

    if (
      comentarioConsulta.error &&
      colunaComentarioBatalhaAusente(comentarioConsulta.error)
    ) {
      comentarioConsulta = await supabase
        .from("comentarios")
        .select("id, padrinho_id, perfil_id, albuns(slug, banda, album)")
        .eq("id", params.id)
        .maybeSingle();
    }

    if (
      comentarioConsulta.error &&
      colunaComentarioPerfilAusente(comentarioConsulta.error)
    ) {
      comentarioConsulta = await supabase
        .from("comentarios")
        .select("id, padrinho_id, albuns(slug, banda, album)")
        .eq("id", params.id)
        .maybeSingle();
    }

    const { data: comentario } = comentarioConsulta;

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

    if (parsed.data.valor === 1 && comentario.padrinho_id) {
      const perfilId =
        "perfil_id" in comentario
          ? (comentario.perfil_id as string | null)
          : null;
      const batalhaId =
        "batalha_id" in comentario
          ? (comentario.batalha_id as string | null)
          : null;
      if (perfilId) {
        await criarNotificacao({
          destinatarioId: comentario.padrinho_id,
          atorId: session.sub,
          atorNome: session.nome,
          tipo: "comentario_curtida",
          texto: textoCurtidaMural(session.nome),
          href: `${perfilHref(perfilId)}#comentario-${comentario.id}`,
          recursoId: comentario.id,
        });
      } else if (batalhaId) {
        const batalhaJoin = (
          "batalhas" in comentario ? comentario.batalhas : null
        ) as
          | { slug?: string; titulo?: string }
          | { slug?: string; titulo?: string }[]
          | null;
        const batalha = Array.isArray(batalhaJoin)
          ? batalhaJoin[0]
          : batalhaJoin;
        const slug = batalha?.slug;
        const titulo = batalha?.titulo ?? "uma batalha";
        if (slug) {
          await criarNotificacao({
            destinatarioId: comentario.padrinho_id,
            atorId: session.sub,
            atorNome: session.nome,
            tipo: "comentario_curtida",
            texto: textoCurtidaBatalha(session.nome, titulo),
            href: `/batalhas/${slug}#comentario-${comentario.id}`,
            recursoId: comentario.id,
          });
        }
      } else {
        const albumJoin = comentario.albuns as
          | { slug?: string; banda?: string; album?: string }
          | { slug?: string; banda?: string; album?: string }[]
          | null;
        const album = Array.isArray(albumJoin) ? albumJoin[0] : albumJoin;
        const slug = album?.slug;
        const rotulo =
          album?.banda && album?.album
            ? `${album.banda} — ${album.album}`
            : "um álbum";
        if (slug) {
          await criarNotificacao({
            destinatarioId: comentario.padrinho_id,
            atorId: session.sub,
            atorNome: session.nome,
            tipo: "comentario_curtida",
            texto: textoCurtidaComentario(session.nome, rotulo),
            href: `/album/${slug}#comentario-${comentario.id}`,
            recursoId: comentario.id,
          });
        }
      }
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
