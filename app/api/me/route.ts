import { NextResponse } from "next/server";
import {
  criarToken,
  getSession,
  setSessionCookie,
} from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { perfilSchema } from "@/lib/validators";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { autenticado: false },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  return NextResponse.json(
    {
      autenticado: true,
      padrinho: {
        id: session.sub,
        nome: session.nome,
        telefone: session.telefone,
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para editar o perfil." },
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
    const parsed = perfilSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Nome inválido." },
        { status: 400 }
      );
    }

    const nome = parsed.data.nome.trim();
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("padrinhos")
      .update({ nome })
      .eq("id", session.sub)
      .eq("ativo", true)
      .select("id, nome, telefone")
      .maybeSingle();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível atualizar o nome." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Conta não encontrada ou desativada." },
        { status: 404 }
      );
    }

    // Preserva jti para não perder direito de editar comentários desta sessão
    const token = await criarToken({
      sub: data.id,
      nome: data.nome,
      telefone: data.telefone,
      jti: session.jti,
    });
    const res = NextResponse.json({
      ok: true,
      padrinho: { id: data.id, nome: data.nome, telefone: data.telefone },
    });
    setSessionCookie(res, token);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao atualizar perfil." },
      { status: 500 }
    );
  }
}
