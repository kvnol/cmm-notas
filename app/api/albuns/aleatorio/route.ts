import { NextResponse } from "next/server";
import { escolherAlbumAleatorio } from "@/lib/album-aleatorio";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PAGINA = 1000;

type AlbumLinha = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
};

async function listarPaginas<T>(
  buscar: (from: number, to: number) => Promise<T[]>
): Promise<T[]> {
  const todos: T[] = [];
  for (let from = 0; ; from += PAGINA) {
    const pagina = await buscar(from, from + PAGINA - 1);
    todos.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return todos;
}

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para sortear um álbum." },
        { status: 401 }
      );
    }

    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const exceto = new URL(req.url).searchParams.get("exceto")?.trim() || null;
    const supabase = getSupabase();

    const albuns = await listarPaginas<AlbumLinha>(async (from, to) => {
      const { data, error } = await supabase
        .from("albuns")
        .select("id, slug, banda, album, capa_url")
        .eq("ativo", true)
        .order("id", { ascending: true })
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as AlbumLinha[];
    });

    if (!albuns.length) {
      return NextResponse.json(
        { erro: "Nenhum álbum disponível para sortear." },
        { status: 404 }
      );
    }

    const votos = await listarPaginas<{ album_id: string }>(async (from, to) => {
      const { data, error } = await supabase
        .from("votos")
        .select("album_id")
        .eq("padrinho_id", session.sub)
        .order("album_id", { ascending: true })
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { album_id: string }[];
    });

    const avaliados = new Set(votos.map((voto) => voto.album_id));
    const escolhido = escolherAlbumAleatorio(albuns, avaliados, {
      excetoSlug: exceto,
    });

    if (!escolhido) {
      return NextResponse.json(
        { erro: "Você já avaliou todos os álbuns." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        slug: escolhido.slug,
        banda: escolhido.banda,
        album: escolhido.album,
        capa_url: escolhido.capa_url,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao sortear um álbum." },
      { status: 500 }
    );
  }
}
