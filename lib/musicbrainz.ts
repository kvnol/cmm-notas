import { aliasBanda } from "./aliases";
import { artistaCompativel, similaridade } from "./capas";

const MAX_GENEROS_MB = 10;

const MB_BASE = "https://musicbrainz.org/ws/2";
/** MusicBrainz exige User-Agent identificável. */
const USER_AGENT =
  "PadrinhosCMM/1.22.0 (https://github.com/kvnol/cmm-notas; contact via GitHub)";

/** Intervalo mínimo entre requests (política ~1 req/s). */
const MB_MIN_INTERVAL_MS = 1100;

const TAGS_IGNORAR = new Set(
  [
    "seen live",
    "favorites",
    "favourites",
    "favorite",
    "favourite",
    "own",
    "wishlist",
    "check later",
    "under 2000 listeners",
    "albums i own",
    "cd",
    "vinyl",
    "digital",
    "download",
    "spotify",
    "apple music",
    "best of",
    "essential",
  ].map((t) => t.toLowerCase())
);

type MbTag = { name?: string; count?: number };

type MbReleaseGroupSearch = {
  "release-groups"?: Array<{
    id?: string;
    title?: string;
    score?: number | string;
    "artist-credit"?: Array<{ name?: string; artist?: { name?: string } }>;
    "primary-type"?: string;
  }>;
};

type MbReleaseGroupLookup = {
  id?: string;
  title?: string;
  genres?: MbTag[];
  tags?: MbTag[];
};

let ultimaRequisicao = 0;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mbFetch(pathAndQuery: string): Promise<Response> {
  const espera = MB_MIN_INTERVAL_MS - (Date.now() - ultimaRequisicao);
  if (espera > 0) await sleep(espera);
  ultimaRequisicao = Date.now();
  return fetch(`${MB_BASE}${pathAndQuery}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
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

function artistaDoCredito(
  credits: Array<{ name?: string; artist?: { name?: string } }> | undefined
): string {
  if (!credits?.length) return "";
  return credits
    .map((c) => c.name?.trim() || c.artist?.name?.trim() || "")
    .filter(Boolean)
    .join(" ");
}

/** Title Case leve para alinhar com tags do Deezer/admin. */
export function formatarGeneroMusicBrainz(nome: string): string {
  return nome
    .trim()
    .split(/(\s+|\/|-)/)
    .map((parte) => {
      if (!parte || /^\s+$/.test(parte) || parte === "/" || parte === "-") {
        return parte;
      }
      if (/^[A-Z0-9]{2,5}$/.test(parte)) return parte;
      return parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase();
    })
    .join("");
}

function tagUtilizavel(nome: string): boolean {
  const n = nome.trim().toLowerCase();
  if (!n || n.length < 2 || n.length > 60) return false;
  if (TAGS_IGNORAR.has(n)) return false;
  if (/^\d{4}$/.test(n)) return false;
  if (/^\d+th\b/.test(n)) return false;
  return true;
}

function ordenarTags(tags: MbTag[]): string[] {
  return [...tags]
    .filter((t) => typeof t.name === "string" && tagUtilizavel(t.name))
    .sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))
    .map((t) => formatarGeneroMusicBrainz(t.name!));
}

function unicosNaOrdem(nomes: string[], limite = MAX_GENEROS_MB): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const nome of nomes) {
    const key = nome.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(nome);
    if (out.length >= limite) break;
  }
  return out;
}

/**
 * Extrai gêneros (lista oficial) + tags com peso, priorizando os oficiais.
 */
export function extrairGenerosMusicBrainz(lookup: {
  genres?: MbTag[];
  tags?: MbTag[];
}): string[] {
  const generos = ordenarTags(lookup.genres ?? []);
  const tags = ordenarTags(
    (lookup.tags ?? []).filter((t) => (Number(t.count) || 0) >= 1)
  );
  return unicosNaOrdem([...generos, ...tags]);
}

async function buscarReleaseGroupId(
  banda: string,
  album: string
): Promise<string | null> {
  const queries = [
    `artist:"${banda}" AND release:"${album}"`,
    `artist:"${banda}" AND releasegroup:"${album}"`,
    `artist:${banda} AND release:${album}`,
  ];

  for (const query of queries) {
    try {
      const res = await mbFetch(
        `/release-group/?query=${encodeURIComponent(query)}&fmt=json&limit=8`
      );
      if (!res.ok) continue;
      const data = (await res.json()) as MbReleaseGroupSearch;
      const candidatos = (data["release-groups"] ?? [])
        .map((rg) => {
          const artist = artistaDoCredito(rg["artist-credit"]);
          const title = rg.title ?? "";
          return {
            id: rg.id ?? "",
            artist,
            title,
            primary: rg["primary-type"] ?? "",
            score:
              scoreMatch(artist, title, banda, album) ||
              Number(rg.score ?? 0) / 100,
          };
        })
        .filter((c) => c.id && c.score >= 0.55)
        .sort((a, b) => {
          const albumBoost = (x: typeof a) =>
            !x.primary || x.primary === "Album" ? 0.05 : 0;
          return b.score + albumBoost(b) - (a.score + albumBoost(a));
        });

      const bom = candidatos.find((c) =>
        artistaCompativel(c.artist, banda)
      );
      if (bom) return bom.id;
      if (candidatos[0]) return candidatos[0].id;
    } catch {
      // próxima query
    }
  }
  return null;
}

async function lookupGenerosReleaseGroup(
  mbid: string
): Promise<string[]> {
  try {
    const res = await mbFetch(
      `/release-group/${encodeURIComponent(mbid)}?inc=genres+tags&fmt=json`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as MbReleaseGroupLookup;
    return extrairGenerosMusicBrainz(data);
  } catch {
    return [];
  }
}

/**
 * Busca gêneros/subgêneros no MusicBrainz para banda + álbum.
 * Respeita o rate limit da API (~1 req/s).
 */
export async function buscarGenerosMusicBrainz(
  bandaOriginal: string,
  album: string
): Promise<string[]> {
  const banda = aliasBanda(bandaOriginal);
  const mbid = await buscarReleaseGroupId(banda, album);
  if (!mbid) return [];
  return lookupGenerosReleaseGroup(mbid);
}
