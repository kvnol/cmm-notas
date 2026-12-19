import { NextResponse } from "next/server";
import {
  nivelAcesso,
  podeAvancarBatalhas,
  podeEditarBatalhas,
  podeExcluirBatalhas,
} from "@/lib/admin-auth";
import { getSession } from "@/lib/auth";
import { nomeRodada } from "@/lib/batalhas";
import {
  carregarBatalhaPorSlug,
  montarDetalhe,
} from "@/lib/batalhas-service";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { editarBatalhaSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const session = await getSession();
    const batalha = await carregarBatalhaPorSlug(params.slug);
    if (!batalha) {
      return NextResponse.json(
        { erro: "Batalha não encontrada." },
        { status: 404 }
      );
    }

    const nivel = session ? await nivelAcesso(req) : null;
    const souCriador = session?.sub === batalha.criador_id;
    const detalhe = await montarDetalhe(batalha, session?.sub);
    return NextResponse.json({
      ...detalhe,
      rodada_nome: nomeRodada(batalha.rodada_atual),
      sou_criador: souCriador,
      pode_editar: souCriador || podeEditarBatalhas(nivel),
      pode_avancar: souCriador || podeAvancarBatalhas(nivel),
      pode_excluir: souCriador || podeExcluirBatalhas(nivel),
      autenticado: Boolean(session),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

export async function PATCH(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = editarBatalhaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const session = await getSession();
    const nivel = await nivelAcesso(req, parsed.data.senha);
    const podeStaff = podeEditarBatalhas(nivel);
    if (!session && !podeStaff) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const batalha = await carregarBatalhaPorSlug(params.slug);
    if (!batalha) {
      return NextResponse.json(
        { erro: "Batalha não encontrada." },
        { status: 404 }
      );
    }

    if (!podeStaff && session?.sub !== batalha.criador_id) {
      return NextResponse.json(
        { erro: "Só o criador, admin ou editor podem editar." },
        { status: 403 }
      );
    }

    const patch: Record<string, string> = {};
    if (parsed.data.titulo) patch.titulo = parsed.data.titulo;
    if (parsed.data.encerramento_em) {
      patch.encerramento_em = parsed.data.encerramento_em;
    }
    if (!Object.keys(patch).length) {
      return NextResponse.json(
        { erro: "Nada para atualizar." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("batalhas")
      .update(patch)
      .eq("id", batalha.id)
      .select("*")
      .single();

    if (error || !data) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao atualizar batalha." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, batalha: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

export async function DELETE(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    let senha: string | undefined;
    try {
      const body = await req.json();
      senha = typeof body?.senha === "string" ? body.senha : undefined;
    } catch {
      /* sem body */
    }

    const session = await getSession();
    const nivel = await nivelAcesso(req, senha);
    const podeStaff = podeExcluirBatalhas(nivel);
    if (!session && !podeStaff) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data: batalha } = await supabase
      .from("batalhas")
      .select("id, criador_id")
      .eq("slug", params.slug)
      .maybeSingle();

    if (!batalha) {
      return NextResponse.json(
        { erro: "Batalha não encontrada." },
        { status: 404 }
      );
    }

    if (!podeStaff && session?.sub !== batalha.criador_id) {
      return NextResponse.json(
        { erro: "Só o criador ou o admin podem excluir." },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("batalhas")
      .delete()
      .eq("id", batalha.id);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao excluir batalha." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
