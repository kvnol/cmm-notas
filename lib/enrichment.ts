import { aliasBanda } from "./aliases";
import {
  artistaCompativel,
  similaridade,
} from "./capas";

export type MetadadosAlbum = {
  ano: number | null;
  genero: string | null;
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

/**
 * Busca metadados no Deezer.
 * Para o ano: consulta várias edições compatíveis e fica com a data mais antiga
 * (evita remaster/reissue como “ano do álbum”).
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
    .slice(0, 8); // limita chamadas ao detalhe

  if (!compativeis.length) {
    const itunes = await buscarMetaItunes(banda, album);
    return {
      ano: itunes.ano,
      genero: itunes.genero,
      deezer_album_id: null,
    };
  }

  const detalhes: Array<{
    id: number;
    ano: number | null;
    genero: string | null;
    score: number;
  }> = [];

  for (const c of compativeis) {
    const det = await detalheAlbumDeezer(c.id);
    if (!det) continue;
    detalhes.push({
      id: c.id,
      ano: anoDeReleaseDate(det.release_date),
      genero: det.genres?.data?.[0]?.name?.trim() || null,
      score: c.score,
    });
  }

  const ano = escolherAnoMaisAntigo(detalhes.map((d) => d.ano));

  // Gênero e id: preferir a edição do ano mais antigo; se empatar, melhor score
  let escolhido = detalhes.find((d) => d.ano === ano) ?? null;
  if (escolhido) {
    const mesmoAno = detalhes.filter((d) => d.ano === ano);
    escolhido = mesmoAno.sort((a, b) => b.score - a.score)[0] ?? escolhido;
  } else {
    escolhido = detalhes.sort((a, b) => b.score - a.score)[0] ?? null;
  }

  // Deezer muitas vezes deixa genres vazio na edição antiga — pega de outra compatível
  let genero =
    escolhido?.genero ??
    detalhes.find((d) => d.genero)?.genero ??
    null;
  let anoFinal = ano;

  // Fallback iTunes quando falta gênero e/ou ano
  if (!genero || anoFinal == null) {
    const itunes = await buscarMetaItunes(banda, album);
    genero = genero ?? itunes.genero;
    anoFinal = anoFinal ?? itunes.ano;
  }

  return {
    ano: anoFinal,
    genero,
    deezer_album_id: escolhido?.id ?? null,
  };
}

async function buscarMetaItunes(
  banda: string,
  album: string
): Promise<{ ano: number | null; genero: string | null }> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    `${banda} ${album}`
  )}&entity=album&limit=8`;
  try {
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) return { ano: null, genero: null };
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

    if (!candidatos.length) return { ano: null, genero: null };

    const anos = candidatos.map((c) => c.ano);
    return {
      ano: escolherAnoMaisAntigo(anos),
      genero: candidatos.find((c) => c.genero)?.genero ?? null,
    };
  } catch {
    return { ano: null, genero: null };
  }
}
