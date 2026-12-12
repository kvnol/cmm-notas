import { NextResponse } from "next/server";
import { adminGestaoAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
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

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("padrinhos")
      .select("nome, telefone")
      .order("nome", { ascending: true });

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao exportar padrinhos." },
        { status: 500 }
      );
    }

    const linhas = ["nome,telefone"];
    for (const p of data ?? []) {
      const nome = `"${String(p.nome).replace(/"/g, '""')}"`;
      linhas.push(`${nome},${p.telefone}`);
    }

    const csv = linhas.join("\n") + "\n";
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="padrinhos-cmm-notas.csv"',
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao exportar." },
      { status: 500 }
    );
  }
}
