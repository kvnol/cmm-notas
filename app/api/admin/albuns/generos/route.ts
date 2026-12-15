import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PAGINA = 1000;

/** Gêneros já usados em algum álbum (para autocomplete do admin). */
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
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    const vistos = new Map<string, string>();

    for (let from = 0; ; from += PAGINA) {
      const { data, error } = await supabase
        .from("albuns")
        .select("genero, generos")
        .order("id", { ascending: true })
        .range(from, from + PAGINA - 1);

      if (error) {
        console.error(error);
        return NextResponse.json(
          { erro: "Erro ao listar gêneros." },
          { status: 500 }
        );
      }

      for (const row of data ?? []) {
        const lista = Array.isArray(row.generos)
          ? row.generos
          : row.genero
            ? [row.genero]
            : [];
        for (const g of lista) {
          if (typeof g !== "string") continue;
          const nome = g.trim().slice(0, 80);
          if (!nome) continue;
          const chave = nome.toLowerCase();
          if (!vistos.has(chave)) vistos.set(chave, nome);
        }
      }

      if ((data ?? []).length < PAGINA) break;
    }

    const generos = [...vistos.values()].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );

    return NextResponse.json({ generos });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar gêneros." },
      { status: 500 }
    );
  }
}
