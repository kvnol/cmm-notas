import { aliasBanda } from "./aliases";
import { artistaCompativel, similaridade } from "./capas";

const DISCOGS_BASE = "https://api.discogs.com";
const USER_AGENT =
  "PadrinhosCMM/1.23.0 (https://github.com/kvnol/cmm-notas; contact via GitHub)";

/** Discogs: 60 req/min — margem segura entre chamadas. */
const DISCOGS_MIN_INTERVAL_MS = 1100;
const MAX_GENEROS = 10;

type DiscogsSearchResult = {
  id?: number;
  type?: string;
  title?: string;
  genre?: string[];
  style?: string[];
  year?: string | number;
  master_id?: number;
};

type DiscogsSearchResponse = {
  results?: DiscogsSearchResult[];
  message?: string;
};

type DiscogsRelease = {
  id?: number;
  title?: string;
  artists?: Array<{ name?: string }>;
  genres?: string[];
  styles?: string[];
};

let ultimaRequisicao = 0;
let avisoTokenLogado = false;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logDiscogs(...args: unknown[]) {
  if (process.env.SYNC_VERBOSE !== "1") return;
  console.log("[discogs]", ...args);
}

function tokenDiscogs(): string | null {
  const t = process.env.DISCOGS_TOKEN?.trim();
  return t || null;
}

async function discogsFetch(pathAndQuery: string): Promise<Response | null> {
  const token = tokenDiscogs();
  if (!token) {
    if (!avisoTokenLogado) {
      avisoTokenLogado = true;
      console.warn(
        "[discogs] DISCOGS_TOKEN ausente — enrichment de gêneros via Discogs desligado."
      );
    }
    return null;
  }

  const espera = DISCOGS_MIN_INTERVAL_MS - (Date.now() - ultimaRequisicao);
  if (espera > 0) await sleep(espera);
  ultimaRequisicao = Date.now();

  return fetch(`${DISCOGS_BASE}${pathAndQuery}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      Authorization: `Discogs token=${token}`,
    },
    next: { revalidate: 0 },
  });
}

function scoreMatch(artista: string, titulo: string, banda: string, album: string) {
  const sArt = similaridade(artista, banda);
  const sAlb = similaridade(titulo, album);
  if (sArt < 0.55 || sAlb < 0.4) return 0;
  return sArt * 0.5 + sAlb * 0.5;
}

/** "Artist - Album" → partes. */
export function partirTituloDiscogs(title: string): {
  artist: string;
  album: string;
} {
  const t = title.trim();
  const sep = t.indexOf(" - ");
  if (sep < 0) return { artist: "", album: t };
  return {
    artist: t.slice(0, sep).trim(),
    album: t.slice(sep + 3).trim(),
  };
}

/**
 * Monta lista de tags: styles (subgênero) primeiro, depois genres.
 */
export function extrairGenerosDiscogs(opts: {
  genres?: string[] | null;
  styles?: string[] | null;
}): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const lista of [opts.styles ?? [], opts.genres ?? []]) {
    for (const bruto of lista) {
      if (typeof bruto !== "string") continue;
      const nome = bruto.trim().slice(0, 80);
      if (!nome) continue;
      const key = nome.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(nome);
      if (out.length >= MAX_GENEROS) return out;
    }
  }
  return out;
}

async function detalheMasterOuRelease(
  tipo: string | undefined,
  id: number
): Promise<{ genres: string[]; styles: string[] }> {
  const path =
    tipo === "master" ? `/masters/${id}` : `/releases/${id}`;
  try {
    const res = await discogsFetch(path);
    if (!res?.ok) return { genres: [], styles: [] };
    const data = (await res.json()) as DiscogsRelease;
    return {
      genres: Array.isArray(data.genres) ? data.genres : [],
      styles: Array.isArray(data.styles) ? data.styles : [],
    };
  } catch {
    return { genres: [], styles: [] };
  }
}

export class DiscogsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiscogsAuthError";
  }
}

/**
 * Busca gêneros/estilos no Discogs para banda + álbum.
 * Requer `DISCOGS_TOKEN` no ambiente (personal access token, não key/secret).
 */
export async function buscarGenerosDiscogs(
  bandaOriginal: string,
  album: string
): Promise<string[]> {
  const banda = aliasBanda(bandaOriginal);
  const q = new URLSearchParams({
    type: "release",
    artist: banda,
    release_title: album,
    per_page: "8",
  });

  let res: Response | null;
  try {
    res = await discogsFetch(`/database/search?${q}`);
  } catch {
    return [];
  }
  if (!res) return [];
  if (!res.ok) {
    const corpo = await res.text().catch(() => "");
    console.error("[discogs] search", res.status, corpo);
    if (res.status === 401 || res.status === 403) {
      throw new DiscogsAuthError(
        "DISCOGS_TOKEN inválido. Use o Personal Access Token (Generate token), não a Consumer Key/Secret."
      );
    }
    return [];
  }

  const data = (await res.json()) as DiscogsSearchResponse;
  logDiscogs(
    `search "${banda}" / "${album}" → ${data.results?.length ?? 0} resultado(s)`
  );

  const candidatos = (data.results ?? [])
    .map((r) => {
      const partes = partirTituloDiscogs(r.title ?? "");
      const artist = partes.artist || banda;
      const title = partes.album || (r.title ?? "");
      return {
        id: r.id ?? 0,
        type: r.type,
        master_id: r.master_id,
        artist,
        title,
        genre: r.genre ?? [],
        style: r.style ?? [],
        score: scoreMatch(artist, title, banda, album),
      };
    })
    .filter((c) => c.id > 0 && c.score >= 0.55)
    .sort((a, b) => b.score - a.score);

  const escolhido =
    candidatos.find((c) => artistaCompativel(c.artist, banda)) ??
    candidatos[0];
  if (!escolhido) {
    logDiscogs("nenhum candidato com score ≥ 0.55");
    return [];
  }

  logDiscogs(
    `match id=${escolhido.id} type=${escolhido.type ?? "?"} score=${escolhido.score.toFixed(2)}` +
      ` · ${escolhido.artist} — ${escolhido.title}`
  );

  let genres = escolhido.genre;
  let styles = escolhido.style;

  if (!genres.length && !styles.length) {
    const detalheId =
      escolhido.type === "master"
        ? escolhido.id
        : escolhido.master_id && escolhido.master_id > 0
          ? escolhido.master_id
          : escolhido.id;
    const tipoDetalhe =
      escolhido.type === "master" ||
      (escolhido.master_id != null && escolhido.master_id > 0)
        ? "master"
        : escolhido.type;
    logDiscogs(`detalhe ${tipoDetalhe}/${detalheId} (search sem genre/style)`);
    const detalhe = await detalheMasterOuRelease(tipoDetalhe, detalheId);
    genres = detalhe.genres;
    styles = detalhe.styles;
  }

  const tags = extrairGenerosDiscogs({ genres, styles });
  logDiscogs(
    `tags: styles=[${(styles ?? []).join(", ") || "—"}]` +
      ` genres=[${(genres ?? []).join(", ") || "—"}]` +
      ` → [${tags.join(", ") || "—"}]`
  );
  return tags;
}
