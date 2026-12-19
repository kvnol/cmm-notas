import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { criarNotificacao, textoNotaTop } from "@/lib/notificacoes";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import {
  carregarPerfilPublico,
  resolverIdPadrinho,
} from "@/lib/padrinhos-perfil";
import {
  ehTipoTop,
  listaDoTipo,
  listarNotasDoTop,
  tabelaTopNotasAusente,
} from "@/lib/top-notas";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { notaSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

function lerNota(body: { nota?: unknown }): { nota?: unknown } {
  if (typeof body.nota === "string") {
    body.nota = Number(body.nota.replace(",", "."));
  }
  if (typeof body.nota === "number") {
    body.nota = Math.round(body.nota * 10) / 10;
  }
  return body;
}

export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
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
    const tipo = new URL(req.url).searchParams.get("tipo");
    if (!ehTipoTop(tipo)) {
      return NextResponse.json({ erro: "Top inválido." }, { status: 400 });
    }
    const alvo = await carregarPerfilPublico(alvoId);
    if (!alvo) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }
    const detalhe = await listarNotasDoTop(alvoId, tipo);
    if (!detalhe) {
      return NextResponse.json(
        { erro: "Não foi possível carregar as notas deste top." },
        { status: 503 }
      );
    }
    return NextResponse.json(detalhe);
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao carregar as notas." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para dar nota." },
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
    if (session.sub === alvoId) {
      return NextResponse.json(
        { erro: "Você não pode dar nota ao próprio top." },
        { status: 400 }
      );
    }

    const body = lerNota(await req.json());
    const tipo = (body as { tipo?: unknown }).tipo;
    if (!ehTipoTop(tipo)) {
      return NextResponse.json({ erro: "Top inválido." }, { status: 400 });
    }
    const parsed = notaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Nota inválida." },
        { status: 400 }
      );
    }

    const alvo = await carregarPerfilPublico(alvoId);
    if (!alvo) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }
    if (!listaDoTipo(alvo, tipo).length) {
      return NextResponse.json(
        { erro: "Este top ainda não tem itens para avaliar." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("top_notas")
      .upsert(
        {
          alvo_id: alvoId,
          autor_id: session.sub,
          tipo,
          nota: parsed.data.nota,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "alvo_id,autor_id,tipo" }
      )
      .select("nota")
      .single();

    if (error) {
      console.error(error);
      if (tabelaTopNotasAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-top-notas.sql no banco para salvar notas nos tops.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível salvar a nota." },
        { status: 500 }
      );
    }

    revalidatePath(`/padrinho/${alvoId}`);
    if (alvo.nickname) revalidatePath(`/padrinho/${alvo.nickname}`);

    await criarNotificacao({
      destinatarioId: alvoId,
      atorId: session.sub,
      atorNome: session.nome,
      tipo: "top_nota",
      texto: textoNotaTop(session.nome, Number(data.nota), tipo),
      href: perfilHref(alvoId, alvo.nickname),
      recursoId: `${alvoId}:${tipo}`,
    });

    return NextResponse.json({ ok: true, nota: Number(data.nota) });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao salvar a nota." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para remover a nota." },
        { status: 401 }
      );
    }
    const alvoId = await resolverIdPadrinho(params.id);
    if (!alvoId) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }

    const url = new URL(req.url);
    let tipo: unknown = url.searchParams.get("tipo");
    if (!tipo) {
      try {
        const body = await req.json();
        tipo = body?.tipo;
      } catch {
        tipo = null;
      }
    }
    if (!ehTipoTop(tipo)) {
      return NextResponse.json({ erro: "Top inválido." }, { status: 400 });
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("top_notas")
      .delete()
      .eq("alvo_id", alvoId)
      .eq("autor_id", session.sub)
      .eq("tipo", tipo);

    if (error) {
      console.error(error);
      if (tabelaTopNotasAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-top-notas.sql no banco para salvar notas nos tops.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível remover a nota." },
        { status: 500 }
      );
    }

    revalidatePath(`/padrinho/${alvoId}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao remover a nota." },
      { status: 500 }
    );
  }
}
