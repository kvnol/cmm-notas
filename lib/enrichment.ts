import { aliasBanda } from "./aliases";
import {
  artistaCompativel,
  similaridade,
} from "./capas";
import { buscarGenerosMusicBrainz } from "./musicbrainz";

export const MAX_GENEROS = 10;

export type MetadadosAlbum = {
  ano: number | null;
  /** Primeiro gênero (compat / exibição rápida). */
  genero: string | null;
  /** Principais + subgêneros (até MAX_GENEROS). */
  generos: string[];
  deezer_album_id: number | null;
};

type DeezerBuscaItem = {
  id: number;
  title: string;
  artist: string;
};

type DeezerDetalhe = {
  id: number;
  release_date?: string;
  genres?: { data?: Array<{ name?: string }> };
};

/** Extrai ano de uma release_date ISO (YYYY-MM-DD). */
export function anoDeReleaseDate(date: string | null | undefined): number | null {
  if (!date || date.length < 4) return null;
  const y = Number(date.slice(0, 4));
  if (!Number.isFinite(y) || y < 1900 || y > 2100) return null;
  return y;
}

/**
 * Entre vários anos candidatos (edições/remasters), fica o mais antigo.
 * Assim um remaster de 2017 não “rouba” o lançamento de 1986.
 */
export function escolherAnoMaisAntigo(anos: Array<number | null | undefined>): number | null {
  const validos = anos.filter(
    (a): a is number => typeof a === "number" && a >= 1900 && a <= 2100
  );
  if (!validos.length) return null;
  return Math.min(...validos);
}

/** Une gêneros preservando ordem de aparição e limitando a N. */
export function mesclarGeneros(
  listas: Array<Array<string | null | undefined>>,
  limite = MAX_GENEROS
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const lista of listas) {
    for (const g of lista) {
      const nome = g?.trim();
      if (!nome) continue;
      const key = nome.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(nome);
      if (out.length >= limite) return out;
    }
  }
  return out;
}

function scoreMatch(artista: string, titulo: string, banda: string, album: string) {
  const sArt = similaridade(artista, banda);
  const sAlb = similaridade(titulo, album);
  if (sArt < 0.55 || sAlb < 0.4) return 0;
  return sArt * 0.5 + sAlb * 0.5;
}

async function buscarCandidatosDeezer(
  banda: string,
  album: string
): Promise<DeezerBuscaItem[]> {
  const queries = [
    `artist:"${banda}" album:"${album}"`,
    `artist:"${banda}" ${album}`,
    `${banda} ${album}`,
  ];
  const out: DeezerBuscaItem[] = [];
  const seen = new Set<number>();

  for (const q of queries) {
    const url = `https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=15`;
    try {
      const res = await fetch(url, { next: { revalidate: 0 } });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        data?: Array<{
          id?: number;
          title?: string;
          artist?: { name?: string };
        }>;
      };
      for (const item of data.data ?? []) {
        if (!item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        out.push({
          id: item.id,
          title: item.title ?? "",
          artist: item.artist?.name ?? "",
        });
      }
      if (
        q.startsWith("artist:") &&
        out.some((c) => artistaCompativel(c.artist, banda))
      ) {
        break;
      }
    } catch {
      // próxima query
    }
  }

  return out;
}

async function detalheAlbumDeezer(id: number): Promise<DeezerDetalhe | null> {
  try {
    const res = await fetch(`https://api.deezer.com/album/${id}`, {
      next: { revalidate: 0 },
    });
    if (!res.ok) return null;
    return (await res.json()) as DeezerDetalhe;
  } catch {
    return null;
  }
}

function generosDeDeezer(det: DeezerDetalhe): string[] {
  return (det.genres?.data ?? [])
    .map((g) => g.name?.trim() || "")
    .filter(Boolean);
}

/**
 * Busca metadados no Deezer (+ fallback iTunes) e enriquece gêneros via MusicBrainz.
 * Ano: lançamento mais antigo entre matches Deezer/iTunes.
 * Gêneros: MusicBrainz primeiro (subgêneros), depois Deezer/iTunes.
 */
export async function buscarMetadadosDeezer(
  bandaOriginal: string,
  album: string
): Promise<MetadadosAlbum> {
  const banda = aliasBanda(bandaOriginal);
  const candidatos = await buscarCandidatosDeezer(banda, album);

  const compativeis = candidatos
    .map((c) => ({
      ...c,
      score: scoreMatch(c.artist, c.title, banda, album),
    }))
    .filter((c) => c.score >= 0.55)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  let generosFontes: string[] = [];
  let anoFinal: number | null = null;
  let deezerId: number | null = null;

  if (!compativeis.length) {
    const itunes = await buscarMetaItunes(banda, album);
    generosFontes = itunes.generos;
    anoFinal = itunes.ano;
  } else {
    const detalhes: Array<{
      id: number;
      ano: number | null;
      generos: string[];
      score: number;
    }> = [];

    for (const c of compativeis) {
      const det = await detalheAlbumDeezer(c.id);
      if (!det) continue;
      detalhes.push({
        id: c.id,
        ano: anoDeReleaseDate(det.release_date),
        generos: generosDeDeezer(det),
        score: c.score,
      });
    }

    const ano = escolherAnoMaisAntigo(detalhes.map((d) => d.ano));

    let escolhido = detalhes.find((d) => d.ano === ano) ?? null;
    if (escolhido) {
      const mesmoAno = detalhes.filter((d) => d.ano === ano);
      escolhido = mesmoAno.sort((a, b) => b.score - a.score)[0] ?? escolhido;
    } else {
      escolhido = detalhes.sort((a, b) => b.score - a.score)[0] ?? null;
    }

    generosFontes = mesclarGeneros([
      escolhido?.generos ?? [],
      ...detalhes.map((d) => d.generos),
    ]);
    anoFinal = ano;
    deezerId = escolhido?.id ?? null;

    if (!generosFontes.length || anoFinal == null) {
      const itunes = await buscarMetaItunes(banda, album);
      generosFontes = mesclarGeneros([generosFontes, itunes.generos]);
      anoFinal = anoFinal ?? itunes.ano;
    }
  }

  const generosMb = await buscarGenerosMusicBrainz(bandaOriginal, album);
  const generos = mesclarGeneros([generosMb, generosFontes]);

  return {
    ano: anoFinal,
    genero: generos[0] ?? null,
    generos,
    deezer_album_id: deezerId,
  };
}

async function buscarMetaItunes(
  banda: string,
  album: string
): Promise<{ ano: number | null; generos: string[] }> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    `${banda} ${album}`
  )}&entity=album&limit=8`;
  try {
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) return { ano: null, generos: [] };
    const data = (await res.json()) as {
      results?: Array<{
        artistName?: string;
        collectionName?: string;
        primaryGenreName?: string;
        releaseDate?: string;
      }>;
    };
    const candidatos = (data.results ?? [])
      .map((r) => ({
        artist: r.artistName ?? "",
        title: r.collectionName ?? "",
        genero: r.primaryGenreName?.trim() || null,
        ano: anoDeReleaseDate(r.releaseDate),
        score: scoreMatch(
          r.artistName ?? "",
          r.collectionName ?? "",
          banda,
          album
        ),
      }))
      .filter((c) => c.score >= 0.55)
      .sort((a, b) => b.score - a.score);

    if (!candidatos.length) return { ano: null, generos: [] };

    return {
      ano: escolherAnoMaisAntigo(candidatos.map((c) => c.ano)),
      generos: mesclarGeneros([candidatos.map((c) => c.genero)]),
    };
  } catch {
    return { ano: null, generos: [] };
  }
}
