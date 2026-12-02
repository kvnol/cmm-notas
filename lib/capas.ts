import { aliasBanda } from "./aliases";
import { semAcentos } from "./slug";

export type ResultadoCapa = {
  url: string;
  fonte: "deezer" | "itunes";
} | null;

/** Normaliza para matching de título/artista. */
export function normalizarParaMatch(texto: string): string {
  return semAcentos(texto)
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\[.*?\]/g, " ")
    .replace(
      /\b(remastered|remaster|deluxe|expanded|anniversary|edition|edicao|edi[cç][aã]o|bonus|live|explicit|version|versao)\b/gi,
      " "
    )
    .replace(/[^a-z0-9\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Similaridade simples 0–1 (Jaccard de tokens + inclusão controlada). */
export function similaridade(a: string, b: string): number {
  const na = normalizarParaMatch(a);
  const nb = normalizarParaMatch(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  // Inclusão só conta se os textos tiverem tamanho parecido
  // (evita "Black" ≈ "Black Sabbath" com score alto)
  if (na.includes(nb) || nb.includes(na)) {
    const ratio =
      Math.min(na.length, nb.length) / Math.max(na.length, nb.length);
    if (ratio >= 0.75) return 0.92;
    if (ratio >= 0.5) return 0.55;
    return 0.25 * ratio;
  }

  const ta = new Set(na.split(" ").filter(Boolean));
  const tb = new Set(nb.split(" ").filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;

  let inter = 0;
  ta.forEach((t) => {
    if (tb.has(t)) inter += 1;
  });
  const uni = ta.size + tb.size - inter;
  return uni === 0 ? 0 : inter / uni;
}

/** Artista precisa bater de verdade — capa errada quase sempre falha aqui. */
export function artistaCompativel(candidato: string, banda: string): boolean {
  return similaridade(candidato, banda) >= 0.55;
}

type Candidato = {
  artist: string;
  title: string;
  url: string;
  fonte: "deezer" | "itunes";
};

function dedupeCandidatos(lista: Candidato[]): Candidato[] {
  const seen = new Set<string>();
  const out: Candidato[] = [];
  for (const c of lista) {
    const key = `${normalizarParaMatch(c.artist)}|${normalizarParaMatch(c.title)}|${c.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

async function buscarDeezer(banda: string, album: string): Promise<Candidato[]> {
  // Sempre artista + álbum; nunca só o título
  const queries = [
    `artist:"${banda}" album:"${album}"`,
    `artist:"${banda}" ${album}`,
    `${banda} ${album}`,
  ];
  const out: Candidato[] = [];

  for (const q of queries) {
    const url = `https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=15`;
    try {
      const res = await fetch(url, { next: { revalidate: 0 } });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        data?: Array<{
          title?: string;
          cover_xl?: string;
          cover_big?: string;
          artist?: { name?: string };
        }>;
      };
      for (const item of data.data ?? []) {
        const cover = item.cover_xl || item.cover_big;
        if (!cover) continue;
        out.push({
          artist: item.artist?.name ?? "",
          title: item.title ?? "",
          url: cover,
          fonte: "deezer",
        });
      }
      // Se a query estruturada já trouxe candidato com artista ok, para
      if (
        q.startsWith("artist:") &&
        out.some((c) => artistaCompativel(c.artist, banda))
      ) {
        break;
      }
    } catch {
      // tenta próxima query
    }
  }

  return dedupeCandidatos(out);
}

async function buscarItunes(banda: string, album: string): Promise<Candidato[]> {
  const term = `${banda} ${album}`;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=album&limit=10`;
  try {
    const res = await fetch(url, { next: { revalidate: 0 } });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        artistName?: string;
        collectionName?: string;
        artworkUrl100?: string;
      }>;
    };
    const out: Candidato[] = [];
    for (const r of data.results ?? []) {
      const art = r.artworkUrl100?.replace("100x100", "600x600");
      if (!art) continue;
      out.push({
        artist: r.artistName ?? "",
        title: r.collectionName ?? "",
        url: art,
        fonte: "itunes",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function escolherMelhor(
  candidatos: Candidato[],
  banda: string,
  album: string
): Candidato | null {
  let melhor: Candidato | null = null;
  let score = 0;

  for (const c of candidatos) {
    const sArt = similaridade(c.artist, banda);
    const sAlb = similaridade(c.title, album);

    // Rejeita capa de outro artista mesmo com título igual/parecido
    if (sArt < 0.55) continue;
    // Título também precisa ser razoável
    if (sAlb < 0.4) continue;

    const s = sArt * 0.5 + sAlb * 0.5;
    if (s > score) {
      score = s;
      melhor = c;
    }
  }

  if (!melhor || score < 0.55) return null;
  return melhor;
}

/** Busca capa no Deezer e, se falhar, no iTunes. */
export async function buscarCapa(
  bandaOriginal: string,
  album: string
): Promise<ResultadoCapa> {
  const banda = aliasBanda(bandaOriginal);

  const deezer = await buscarDeezer(banda, album);
  const melhorDeezer = escolherMelhor(deezer, banda, album);
  if (melhorDeezer) {
    return { url: melhorDeezer.url, fonte: "deezer" };
  }

  const itunes = await buscarItunes(banda, album);
  const melhorItunes = escolherMelhor(itunes, banda, album);
  if (melhorItunes) {
    return { url: melhorItunes.url, fonte: "itunes" };
  }

  return null;
}
