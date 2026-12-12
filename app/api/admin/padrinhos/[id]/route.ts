import { NextResponse } from "next/server";
import { adminGestaoAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { adminPadrinhoPatchSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    if (!(await adminGestaoAutorizado(req, body?.senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const parsed = adminPadrinhoPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const update: { nome?: string; ativo?: boolean } = {};
    if (parsed.data.nome != null) update.nome = parsed.data.nome.trim();
    if (parsed.data.ativo != null) update.ativo = parsed.data.ativo;

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("padrinhos")
      .update(update)
      .eq("id", params.id)
      .select("id, nome, ativo")
      .maybeSingle();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao atualizar padrinho." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, padrinho: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao atualizar padrinho." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    let senha: string | undefined;
    try {
      const body = await req.json();
      senha = body?.senha;
    } catch {
      senha = new URL(req.url).searchParams.get("senha") ?? undefined;
    }

    if (!(await adminGestaoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    // votos têm ON DELETE CASCADE
    const { error } = await supabase
      .from("padrinhos")
      .delete()
      .eq("id", params.id);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao remover padrinho." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao remover padrinho." },
      { status: 500 }
    );
  }
}
