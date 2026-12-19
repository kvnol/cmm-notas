import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { criarNotificacao, textoRespostaComentario } from "@/lib/notificacoes";
import { notificarDiscussaoAlbum } from "@/lib/notificacoes-engajamento";
import {
  notificarSeguidores,
  textoSeguindoComentarioAlbum,
} from "@/lib/seguir";
import { comentarioPorClientId } from "@/lib/comentario-idempotencia";
import { carregarArvoreComentarios } from "@/lib/comentarios";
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

export async function GET(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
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

    const lista = await carregarArvoreComentarios({
      campo: "album_id",
      alvoId: album.id,
      ordem: parsed.data.ordem,
    });
    if (!lista.ok) {
      return NextResponse.json(
        { erro: lista.erro },
        { status: lista.status }
      );
    }

    return NextResponse.json({
      comentarios: lista.comentarios,
      ordem: parsed.data.ordem,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar comentários." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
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
    const existente = await comentarioPorClientId(
      session.sub,
      parsed.data.client_id
    );
    if (existente) {
      return NextResponse.json({ comentario: existente, duplicado: true });
    }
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
        ...(parsed.data.client_id ? { client_id: parsed.data.client_id } : {}),
      })
      .select(
        "id, album_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado"
      )
      .single();

    if (error && parsed.data.client_id && /client_id|duplicate|unique/i.test(error.message ?? "")) {
      const deNovo = await comentarioPorClientId(
        session.sub,
        parsed.data.client_id
      );
      if (deNovo) {
        return NextResponse.json({ comentario: deNovo, duplicado: true });
      }
    }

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

    const rotulo = `${album.banda} — ${album.album}`;
    if (destinatarioResposta) {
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
    await notificarSeguidores({
      seguidoId: session.sub,
      atorNome: session.nome,
      acao: "comentarios_album",
      texto: textoSeguindoComentarioAlbum(session.nome, rotulo),
      href: `/album/${album.slug}#comentario-${data.id}`,
      recursoId: `calbum:${data.id}`,
    });
    await notificarDiscussaoAlbum({
      albumId: album.id,
      slug: album.slug,
      rotulo,
      autorId: session.sub,
      autorNome: session.nome,
      comentarioId: data.id,
      excetoIds: destinatarioResposta ? [destinatarioResposta] : [],
    });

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
        fixado: false,
        pode_fixar: false,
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
