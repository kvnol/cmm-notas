import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { buscarPadrinhosParaCaster } from "@/lib/casters";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const url = new URL(req.url);
    const senha = url.searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const q = url.searchParams.get("q") ?? "";
    const padrinhos = await buscarPadrinhosParaCaster(q);
    return NextResponse.json({ padrinhos });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao buscar padrinhos." },
      { status: 500 }
    );
  }
}
