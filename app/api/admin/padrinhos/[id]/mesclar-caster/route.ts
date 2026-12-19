import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { adminGestaoAutorizado } from "@/lib/admin-auth";
import {
  listarNotasCastersOrfas,
  mesclarNotasCastersComPadrinho,
} from "@/lib/casters";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Lista órfãs que batem com o nome do padrinho (preview). */
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const senha = new URL(req.url).searchParams.get("senha");
    if (!(await adminGestaoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { data: pad } = await getSupabase()
      .from("padrinhos")
      .select("id, nome")
      .eq("id", params.id)
      .maybeSingle();
    if (!pad) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }

    const nome =
      new URL(req.url).searchParams.get("nome")?.trim() || pad.nome;
    const orfas = await listarNotasCastersOrfas({ nome });
    return NextResponse.json({ nome, orfas });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao listar notas órfãs." },
      { status: 500 }
    );
  }
}

/** Mescla notas de texto puro com este padrinho. */
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    if (!(await adminGestaoAutorizado(req, body?.senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const notaIds = Array.isArray(body?.notaIds)
      ? body.notaIds.filter((x: unknown) => typeof x === "string")
      : undefined;
    const nome =
      typeof body?.nome === "string" && body.nome.trim()
        ? body.nome.trim()
        : undefined;

    const resultado = await mesclarNotasCastersComPadrinho({
      padrinhoId: params.id,
      notaIds,
      nome,
    });

    if (!resultado.ok) {
      return NextResponse.json({ erro: resultado.erro }, { status: 400 });
    }

    revalidatePath("/padrinhos");
    revalidatePath(`/padrinho/${params.id}`);
    revalidatePath("/");
    invalidarRanking();

    return NextResponse.json({
      ok: true,
      qtd: resultado.qtd,
      ignoradas: resultado.ignoradas,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao mesclar caster." },
      { status: 500 }
    );
  }
}
