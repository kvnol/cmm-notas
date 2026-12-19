import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { criarNotificacao, textoNovoSeguidor } from "@/lib/notificacoes";
import { resolverIdPadrinho } from "@/lib/padrinhos-perfil";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import {
  colunaSeguindoAusente,
  parsePrefsSeguir,
  prefsSeguirPadrao,
  temAlgumaAcaoSeguir,
} from "@/lib/seguir";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MIGRAR =
  "Rode supabase/migrate-seguir.sql no banco para seguir padrinhos.";

async function alvoSeguir(chave: string) {
  const id = await resolverIdPadrinho(chave);
  if (!id) return { erro: "Padrinho não encontrado.", status: 404 as const };
  return { id };
}

function respostaTabelaAusente(error: { message?: string; code?: string } | null) {
  if (colunaSeguindoAusente(error)) {
    return NextResponse.json({ erro: MIGRAR }, { status: 503 });
  }
  return null;
}

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { seguindo: false, prefs: prefsSeguirPadrao() },
        { status: 200 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json({ erro: "Supabase não configurado." }, { status: 503 });
    }
    const alvo = await alvoSeguir(params.id);
    if ("erro" in alvo) {
      return NextResponse.json({ erro: alvo.erro }, { status: alvo.status });
    }
    if (alvo.id === session.sub) {
      return NextResponse.json({ seguindo: false, proprio: true, prefs: prefsSeguirPadrao() });
    }

    const { data, error } = await getSupabase()
      .from("seguindo")
      .select(
        "notas, tops, comentarios_album, mural, batalha_voto, batalha_comentario"
      )
      .eq("seguidor_id", session.sub)
      .eq("seguido_id", alvo.id)
      .maybeSingle();

    const ausente = respostaTabelaAusente(error);
    if (ausente) return ausente;
    if (error) {
      console.error(error);
      return NextResponse.json({ erro: "Erro ao carregar." }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({
        seguindo: false,
        prefs: prefsSeguirPadrao(),
      });
    }

    return NextResponse.json({
      seguindo: true,
      prefs: parsePrefsSeguir(data) ?? prefsSeguirPadrao(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para seguir." },
        { status: 401 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json({ erro: "Supabase não configurado." }, { status: 503 });
    }
    const alvo = await alvoSeguir(params.id);
    if ("erro" in alvo) {
      return NextResponse.json({ erro: alvo.erro }, { status: alvo.status });
    }
    if (alvo.id === session.sub) {
      return NextResponse.json(
        { erro: "Você não pode seguir a si mesmo." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const prefs = parsePrefsSeguir(body);
    if (!prefs || !temAlgumaAcaoSeguir(prefs)) {
      return NextResponse.json(
        { erro: "Marque pelo menos uma ação para acompanhar." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: jaSeguia } = await supabase
      .from("seguindo")
      .select("seguidor_id")
      .eq("seguidor_id", session.sub)
      .eq("seguido_id", alvo.id)
      .maybeSingle();

    const { error } = await supabase.from("seguindo").upsert(
      {
        seguidor_id: session.sub,
        seguido_id: alvo.id,
        ...prefs,
      },
      { onConflict: "seguidor_id,seguido_id" }
    );

    const ausente = respostaTabelaAusente(error);
    if (ausente) return ausente;
    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível salvar." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "perfil",
      acao: "perfil.seguir",
      resultado: "sucesso",
      detalhe: jaSeguia ? "Atualizou preferências de seguir" : "Seguiu padrinho",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "padrinho", id: alvo.id },
      meta: prefs,
    });

    if (!jaSeguia) {
      await criarNotificacao({
        destinatarioId: alvo.id,
        atorId: session.sub,
        atorNome: session.nome,
        tipo: "novo_seguidor",
        texto: textoNovoSeguidor(session.nome),
        href: perfilHref(session.sub),
        recursoId: session.sub,
      });
    }

    return NextResponse.json({ ok: true, seguindo: true, prefs });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para deixar de seguir." },
        { status: 401 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json({ erro: "Supabase não configurado." }, { status: 503 });
    }
    const alvo = await alvoSeguir(params.id);
    if ("erro" in alvo) {
      return NextResponse.json({ erro: alvo.erro }, { status: alvo.status });
    }

    const { error } = await getSupabase()
      .from("seguindo")
      .delete()
      .eq("seguidor_id", session.sub)
      .eq("seguido_id", alvo.id);

    const ausente = respostaTabelaAusente(error);
    if (ausente) return ausente;
    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível deixar de seguir." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "perfil",
      acao: "perfil.deixar-de-seguir",
      resultado: "sucesso",
      detalhe: "Deixou de seguir padrinho",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "padrinho", id: alvo.id },
    });

    return NextResponse.json({
      ok: true,
      seguindo: false,
      prefs: prefsSeguirPadrao(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
