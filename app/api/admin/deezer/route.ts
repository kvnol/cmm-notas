import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import {
  dadosAlbumDeezer,
  extrairIdDeezer,
  sugestoesAlbumDeezer,
} from "@/lib/deezer-album-admin";
import { mesclarGeneros } from "@/lib/enrichment";
import { buscarGenerosMusicBrainz } from "@/lib/musicbrainz";

export const dynamic = "force-dynamic";

async function lerDeezer(url: string): Promise<unknown | null> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const senha = searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const ref = (searchParams.get("ref") ?? searchParams.get("id") ?? "").trim();
    const id = ref ? extrairIdDeezer(ref) : null;
    if (ref && id == null && searchParams.get("id")) {
      return NextResponse.json(
        { erro: "ID do Deezer inválido." },
        { status: 400 }
      );
    }

    if (id != null) {
      const payload = await lerDeezer(`https://api.deezer.com/album/${id}`);
      const album = dadosAlbumDeezer(payload);
      if (!album) {
        return NextResponse.json(
          { erro: "Álbum não encontrado no Deezer." },
          { status: 404 }
        );
      }
      try {
        const mb = await buscarGenerosMusicBrainz(album.banda, album.album);
        if (mb.length) {
          album.generos = mesclarGeneros([mb, album.generos]);
        }
      } catch {
        /* Deezer segue válido sem MusicBrainz */
      }
      return NextResponse.json({ album });
    }

    const q = (searchParams.get("q") ?? "").trim().slice(0, 80);
    if (q.length < 2) {
      return NextResponse.json({ itens: [] });
    }

    const payload = await lerDeezer(
      `https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=12`
    );
    if (!payload) {
      return NextResponse.json(
        { erro: "O Deezer não respondeu agora." },
        { status: 502 }
      );
    }
    return NextResponse.json({ itens: sugestoesAlbumDeezer(payload) });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Não foi possível buscar no Deezer." },
      { status: 502 }
    );
  }
}
