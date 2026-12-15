import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { buscarGenerosDiscogs } from "@/lib/discogs";

export const dynamic = "force-dynamic";

/** Busca gêneros/estilos no Discogs para banda + álbum (admin). */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const senha = searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (!process.env.DISCOGS_TOKEN?.trim()) {
      return NextResponse.json(
        {
          erro:
            "Configure DISCOGS_TOKEN no ambiente (Discogs → Settings → Developer).",
        },
        { status: 503 }
      );
    }

    const banda = (searchParams.get("banda") ?? "").trim().slice(0, 120);
    const album = (searchParams.get("album") ?? "").trim().slice(0, 120);
    if (banda.length < 1 || album.length < 1) {
      return NextResponse.json(
        { erro: "Informe banda e álbum." },
        { status: 400 }
      );
    }

    const generos = await buscarGenerosDiscogs(banda, album);
    return NextResponse.json({
      generos,
      encontrados: generos.length,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Não foi possível consultar o Discogs." },
      { status: 502 }
    );
  }
}
