import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { comentarioPorClientId } from "@/lib/comentario-idempotencia";
import {
  carregarArvoreComentarios,
  colunaComentarioPerfilAusente,
} from "@/lib/comentarios";
import {
  criarNotificacao,
  textoRecadoPerfil,
  textoRespostaMural,
} from "@/lib/notificacoes";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { resolverIdPadrinho } from "@/lib/padrinhos-perfil";
import { notificarSeguidores, textoSeguindoMural } from "@/lib/seguir";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import {
  comentarioSchema,
  comentariosQuerySchema,
} from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({ comentarios: [] });
    }

    const alvoId = await resolverIdPadrinho(params.id);
    if (!alvoId) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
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

    const lista = await carregarArvoreComentarios({
      campo: "perfil_id",
      alvoId,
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
      { erro: "Erro interno ao listar o mural." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para escrever no mural." },
        { status: 401 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const alvoId = await resolverIdPadrinho(params.id);
    if (!alvoId) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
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
      const { data: parent, error: erroPai } = await supabase
        .from("comentarios")
        .select("id, perfil_id, parent_id, padrinho_id")
        .eq("id", parentId)
        .maybeSingle();

      if (erroPai && colunaComentarioPerfilAusente(erroPai)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-comentarios-perfil.sql no banco para o mural do perfil.",
          },
          { status: 503 }
        );
      }

      if (!parent || parent.perfil_id !== alvoId) {
        return NextResponse.json(
          { erro: "Comentário pai inválido." },
          { status: 400 }
        );
      }
      destinatarioResposta = parent.padrinho_id;
      if (parent.parent_id) parentId = parent.parent_id;
    }

    const { data, error } = await supabase
      .from("comentarios")
      .insert({
        album_id: null,
        perfil_id: alvoId,
        padrinho_id: session.sub,
        parent_id: parentId,
        texto: parsed.data.texto.trim(),
        sessao_jti: session.jti,
        ...(parsed.data.client_id ? { client_id: parsed.data.client_id } : {}),
      })
      .select(
        "id, album_id, perfil_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado"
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
      if (colunaComentarioPerfilAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-comentarios-perfil.sql no banco para o mural do perfil.",
          },
          { status: 503 }
        );
      }
      logAcao({
        categoria: "comentario",
        acao: "comentario.mural",
        resultado: "erro",
        detalhe: "Falha ao publicar recado",
        ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
        alvo: { tipo: "padrinho", id: alvoId },
        erro: { resumo: "Erro ao salvar.", detalhe: error },
      });
      return NextResponse.json(
        { erro: "Não foi possível publicar no mural." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "comentario",
      acao: "comentario.mural",
      resultado: "sucesso",
      detalhe: parentId ? "Resposta no mural" : "Recado no mural",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "padrinho", id: alvoId },
      meta: { comentario_id: data.id },
    });

    const href = `${perfilHref(alvoId)}#comentario-${data.id}`;
    const { data: dono } = await supabase
      .from("padrinhos")
      .select("nome")
      .eq("id", alvoId)
      .maybeSingle();
    await notificarSeguidores({
      seguidoId: session.sub,
      atorNome: session.nome,
      acao: "mural",
      texto: textoSeguindoMural(session.nome, dono?.nome ?? "um padrinho"),
      href,
      recursoId: `mural:${data.id}`,
    });
    if (destinatarioResposta) {
      await criarNotificacao({
        destinatarioId: destinatarioResposta,
        atorId: session.sub,
        atorNome: session.nome,
        tipo: "comentario_resposta",
        texto: textoRespostaMural(session.nome),
        href,
        recursoId: data.id,
      });
    } else {
      await criarNotificacao({
        destinatarioId: alvoId,
        atorId: session.sub,
        atorNome: session.nome,
        tipo: "perfil_recado",
        texto: textoRecadoPerfil(session.nome),
        href,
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
        fixado: false,
        pode_fixar: false,
        respostas: [],
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao publicar no mural." },
      { status: 500 }
    );
  }
}
