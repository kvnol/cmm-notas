import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const senha = new URL(req.url).searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("batalhas")
      .select(
        "id, slug, titulo, status, rodada_atual, encerramento_em, criado_em, criador_id, padrinhos(nome)"
      )
      .order("criado_em", { ascending: false });

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao listar batalhas." },
        { status: 500 }
      );
    }

    const batalhas = (data ?? []).map((b) => {
      const p = b.padrinhos as unknown as { nome: string } | null;
      return {
        id: b.id,
        slug: b.slug,
        titulo: b.titulo,
        status: b.status,
        rodada_atual: b.rodada_atual,
        encerramento_em: b.encerramento_em,
        criado_em: b.criado_em,
        criador_id: b.criador_id,
        criador_nome: p?.nome ?? "Padrinho",
      };
    });

    return NextResponse.json({ batalhas });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
