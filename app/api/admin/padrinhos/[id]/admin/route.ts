import { NextResponse } from "next/server";
import { adminAutorizado, colunaAdminAusente } from "@/lib/admin-auth";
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
    if (!adminAutorizado(req, body?.senha)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (typeof body?.admin !== "boolean") {
      return NextResponse.json(
        { erro: "Informe se o padrinho é admin." },
        { status: 400 }
      );
    }

    const { data, error } = await getSupabase()
      .from("padrinhos")
      .update({ admin: body.admin })
      .eq("id", params.id)
      .select("id, nome, admin")
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaAdminAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-padrinhos-admin.sql no banco para definir admins.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Erro ao atualizar o admin do padrinho." },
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
      { erro: "Erro interno ao atualizar o admin." },
      { status: 500 }
    );
  }
}
