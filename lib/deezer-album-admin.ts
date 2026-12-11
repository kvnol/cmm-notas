import { anoDeReleaseDate } from "./enrichment";

export type SugestaoAlbumDeezer = {
  id: number;
  artista: string;
  titulo: string;
  capa: string | null;
};

export type DadosAlbumDeezer = {
  deezer_album_id: number;
  banda: string;
  album: string;
  ano: number | null;
  generos: string[];
  capa_url: string | null;
};

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function urlHttps(valor: unknown): string | null {
  const url = texto(valor);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Aceita ID numérico ou link do Deezer, inclusive com idioma no caminho. */
export function extrairIdDeezer(valor: string): number | null {
  const textoLimpo = valor.trim();
  if (!textoLimpo) return null;
  if (/^\d+$/.test(textoLimpo)) {
    const id = Number(textoLimpo);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  const link = textoLimpo.match(
    /(?:deezer\.com\/(?:[a-z]{2}\/)?album\/|deezer\.com\/album\/)(\d+)/i
  );
  if (link?.[1]) {
    const id = Number(link[1]);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
  return null;
}

export function sugestoesAlbumDeezer(payload: unknown): SugestaoAlbumDeezer[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];

  const out: SugestaoAlbumDeezer[] = [];
  const vistos = new Set<number>();
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      id?: unknown;
      title?: unknown;
      cover_medium?: unknown;
      cover_small?: unknown;
      artist?: { name?: unknown };
    };
    const id = typeof row.id === "number" ? row.id : Number(row.id);
    if (!Number.isSafeInteger(id) || id <= 0 || vistos.has(id)) continue;
    const titulo = texto(row.title);
    const artista = texto(row.artist?.name);
    if (!titulo || !artista) continue;
    vistos.add(id);
    out.push({
      id,
      artista,
      titulo,
      capa: urlHttps(row.cover_medium) ?? urlHttps(row.cover_small),
    });
    if (out.length >= 8) break;
  }
  return out;
}

export function dadosAlbumDeezer(payload: unknown): DadosAlbumDeezer | null {
  if (!payload || typeof payload !== "object") return null;
  const row = payload as {
    id?: unknown;
    title?: unknown;
    release_date?: unknown;
    cover_xl?: unknown;
    cover_big?: unknown;
    cover_medium?: unknown;
    artist?: { name?: unknown };
    genres?: { data?: Array<{ name?: unknown }> };
    error?: unknown;
  };
  if (row.error) return null;
  const id = typeof row.id === "number" ? row.id : Number(row.id);
  const album = texto(row.title);
  const banda = texto(row.artist?.name);
  if (!Number.isSafeInteger(id) || id <= 0 || !album || !banda) return null;

  const generos: string[] = [];
  const vistos = new Set<string>();
  for (const genero of row.genres?.data ?? []) {
    const nome = texto(genero?.name).slice(0, 80);
    if (!nome) continue;
    const chave = nome.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    generos.push(nome);
    if (generos.length >= 10) break;
  }

  return {
    deezer_album_id: id,
    banda,
    album,
    ano: anoDeReleaseDate(
      typeof row.release_date === "string" ? row.release_date : null
    ),
    generos,
    capa_url:
      urlHttps(row.cover_xl) ??
      urlHttps(row.cover_big) ??
      urlHttps(row.cover_medium),
  };
}
