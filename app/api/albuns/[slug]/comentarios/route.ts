import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { criarNotificacao, textoRespostaComentario } from "@/lib/notificacoes";
import {
  montarArvoreComentarios,
  type ComentarioRow,
} from "@/lib/comentarios";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import {
  comentarioSchema,
  comentariosQuerySchema,
} from "@/lib/validators";

export const dynamic = "force-dynamic";

async function getAlbum(slug: string) {
  const supabase = getSupabase();
  const { data } = await supabase
    .from("albuns")
    .select("id, banda, album, slug")
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();
  return data;
}

export async function GET(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({ comentarios: [] });
    }

    const { searchParams } = new URL(req.url);
    const parsed = comentariosQuerySchema.safeParse({
      ordem: searchParams.get("ordem") ?? "recentes",
    });
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Parâmetros inválidos." },
        { status: 400 }
      );
    }

    const album = await getAlbum(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from("comentarios")
      .select(
        "id, album_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado, padrinhos(nome)"
      )
      .eq("album_id", album.id);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao listar comentários." },
        { status: 500 }
      );
    }

    const ids = (rows ?? []).map((r) => r.id);
    const likesMap = new Map<string, { likes: number; dislikes: number }>();
    const meuVotoMap = new Map<string, 1 | -1>();

    if (ids.length) {
      const { data: reacoes } = await supabase
        .from("comentario_reacoes")
        .select("comentario_id, padrinho_id, valor")
        .in("comentario_id", ids);

      const session = await getSession();
      for (const r of reacoes ?? []) {
        const cur = likesMap.get(r.comentario_id) ?? {
          likes: 0,
          dislikes: 0,
        };
        if (r.valor === 1) cur.likes += 1;
        else if (r.valor === -1) cur.dislikes += 1;
        likesMap.set(r.comentario_id, cur);

        if (session && r.padrinho_id === session.sub) {
          meuVotoMap.set(r.comentario_id, r.valor as 1 | -1);
        }
      }
    }

    const session = await getSession();
    const comentarios = montarArvoreComentarios({
      rows: (rows ?? []) as unknown as ComentarioRow[],
      likesMap,
      meuVotoMap,
      session: session
        ? { sub: session.sub, jti: session.jti }
        : null,
      ordem: parsed.data.ordem,
    });

    return NextResponse.json({ comentarios, ordem: parsed.data.ordem });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar comentários." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para comentar." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = comentarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const album = await getAlbum(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    let parentId = parsed.data.parent_id ?? null;
    let destinatarioResposta: string | null = null;

    if (parentId) {
      const { data: parent } = await supabase
        .from("comentarios")
        .select("id, album_id, parent_id, padrinho_id")
        .eq("id", parentId)
        .maybeSingle();

      if (!parent || parent.album_id !== album.id) {
        return NextResponse.json(
          { erro: "Comentário pai inválido." },
          { status: 400 }
        );
      }
      destinatarioResposta = parent.padrinho_id;
      // Flatten: resposta a uma resposta fica no mesmo nível do pai raiz
      if (parent.parent_id) parentId = parent.parent_id;
    }

    const { data, error } = await supabase
      .from("comentarios")
      .insert({
        album_id: album.id,
        padrinho_id: session.sub,
        parent_id: parentId,
        texto: parsed.data.texto.trim(),
        sessao_jti: session.jti,
      })
      .select(
        "id, album_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado"
      )
      .single();

    if (error || !data) {
      console.error(error);
      logAcao({
        categoria: "comentario",
        acao: "comentario.publicar",
        resultado: "erro",
        detalhe: "Falha ao publicar comentário",
        ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
        alvo: { tipo: "album", rotulo: params.slug },
        erro: { resumo: "Erro ao salvar.", detalhe: error },
      });
      return NextResponse.json(
        { erro: "Não foi possível publicar o comentário." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "comentario",
      acao: "comentario.publicar",
      resultado: "sucesso",
      detalhe: parentId ? "Resposta publicada" : "Comentário publicado",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "album", rotulo: params.slug },
      meta: { comentario_id: data.id },
    });

    if (destinatarioResposta) {
      const rotulo = `${album.banda} — ${album.album}`;
      await criarNotificacao({
        destinatarioId: destinatarioResposta,
        atorId: session.sub,
        atorNome: session.nome,
        tipo: "comentario_resposta",
        texto: textoRespostaComentario(session.nome, rotulo),
        href: `/album/${album.slug}#comentario-${data.id}`,
        recursoId: data.id,
      });
    }

    return NextResponse.json({
      ok: true,
      comentario: {
        ...data,
        padrinho_nome: session.nome,
        likes: 0,
        dislikes: 0,
        respostas_count: 0,
        score: 0,
        meu_voto: null,
        pode_editar: true,
        respostas: [],
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao comentar." },
      { status: 500 }
    );
  }
}
