import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { buscarGenerosMusicBrainz } from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

/** Busca gêneros no MusicBrainz para banda + álbum (admin). */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const senha = searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const banda = (searchParams.get("banda") ?? "").trim().slice(0, 120);
    const album = (searchParams.get("album") ?? "").trim().slice(0, 120);
    if (banda.length < 1 || album.length < 1) {
      return NextResponse.json(
        { erro: "Informe banda e álbum." },
        { status: 400 }
      );
    }

    const generos = await buscarGenerosMusicBrainz(banda, album);
    return NextResponse.json({
      generos,
      encontrados: generos.length,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Não foi possível consultar o MusicBrainz." },
      { status: 502 }
    );
  }
}
