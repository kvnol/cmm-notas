import { NextResponse } from "next/server";
import {
  colunaPapelAusente,
  nivelAcesso,
  normalizarPapel,
  podeDefinirPapel,
} from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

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

    const body = await req.json().catch(() => ({}));
    const nivel = await nivelAcesso(req, body?.senha);
    if (!podeDefinirPapel(nivel)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    let papel = normalizarPapel(body?.papel);
    if (body?.papel === null || body?.papel === "") {
      papel = null;
    } else if (typeof body?.admin === "boolean" && body.papel == null) {
      // Compat com o toggle antigo.
      papel = body.admin ? "editor" : null;
    } else if (body?.papel != null && papel == null) {
      return NextResponse.json(
        { erro: "Papel inválido. Use admin, editor ou null." },
        { status: 400 }
      );
    }

    const { data, error } = await getSupabase()
      .from("padrinhos")
      .update({ papel })
      .eq("id", params.id)
      .select("id, nome, papel")
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaPapelAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-padrinhos-papel.sql no banco para definir papéis.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Erro ao atualizar o papel do padrinho." },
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
      { erro: "Erro interno ao atualizar o papel." },
      { status: 500 }
    );
  }
}
