import { NextResponse } from "next/server";
import { adminAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Busca álbuns (com ou sem capa) para correção manual no admin. */
export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(req.url);
    const senha = searchParams.get("senha");
    if (!adminAutorizado(req, senha)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const busca = (searchParams.get("busca") ?? "").trim();
    if (busca.length < 2) {
      return NextResponse.json({
        albuns: [],
        aviso: "Digite ao menos 2 caracteres.",
      });
    }

    const termo = busca.replace(/[%_,]/g, " ");
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("albuns")
      .select("slug, banda, album, episodio, capa_url, capa_fonte")
      .eq("ativo", true)
      .or(`banda.ilike.%${termo}%,album.ilike.%${termo}%`)
      .order("episodio", { ascending: false, nullsFirst: false })
      .limit(20);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao buscar álbuns." },
        { status: 500 }
      );
    }

    return NextResponse.json({ albuns: data ?? [] });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao buscar álbuns." },
      { status: 500 }
    );
  }
}
