import { unstable_cache } from "next/cache";

export type PodcastEpisodio = {
  episodio: number;
  titulo: string;
  audioUrl: string;
  duracao: string | null;
  link: string | null;
};

const FEED_PADRAO = "https://anchor.fm/s/e8a17b68/podcast/rss";

export function podcastRssUrl(): string {
  return (
    process.env.PODCAST_RSS_URL?.trim() ||
    process.env.NEXT_PUBLIC_PODCAST_RSS_URL?.trim() ||
    FEED_PADRAO
  );
}

function textoTag(bloco: string, tag: string): string | null {
  const cdata = bloco.match(
    new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, "i")
  );
  if (cdata?.[1] != null) return cdata[1].trim();
  const plain = bloco.match(
    new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i")
  );
  if (plain?.[1] != null) {
    return plain[1].replace(/<[^>]+>/g, "").trim();
  }
  return null;
}

function attr(bloco: string, tag: string, nome: string): string | null {
  const m = bloco.match(
    new RegExp(`<${tag}\\b[^>]*\\b${nome}=["']([^"']+)["'][^>]*/?>`, "i")
  );
  return m?.[1]?.trim() || null;
}

/** Extrai número do episódio de títulos tipo "CMM #794 - …". */
export function episodioDoTitulo(titulo: string): number | null {
  const m = titulo.match(/\bCMM\s*#?\s*(\d+)\b/i) || titulo.match(/#\s*(\d+)\b/);
  if (!m?.[1]) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parsePodcastRss(xml: string): Map<number, PodcastEpisodio> {
  const mapa = new Map<number, PodcastEpisodio>();
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const item of items) {
    const titulo = textoTag(item, "title") ?? "";
    const audioUrl = attr(item, "enclosure", "url");
    if (!audioUrl) continue;

    // Título "CMM #N" é a fonte canônica do catálogo. O feed da Anchor tem
    // dezenas de itunes:episode defasados (ex.: #112 marcado como 111) — se
    // preferirmos a tag, o MP3 do episódio vizinho sobrescreve a chave certa.
    const doTitulo = episodioDoTitulo(titulo);
    const epTag = textoTag(item, "itunes:episode");
    const daTag = epTag ? Number(epTag) : NaN;
    let episodio = doTitulo ?? NaN;
    if (!Number.isFinite(episodio) || episodio <= 0) {
      episodio = Number.isFinite(daTag) && daTag > 0 ? daTag : NaN;
    }
    if (!Number.isFinite(episodio) || episodio <= 0) continue;

    // Prefere o item mais recente se houver duplicata
    if (mapa.has(episodio)) continue;

    mapa.set(episodio, {
      episodio,
      titulo,
      audioUrl,
      duracao: textoTag(item, "itunes:duration"),
      link: textoTag(item, "link"),
    });
  }

  return mapa;
}

async function carregarMapaEpisodios(): Promise<Map<number, PodcastEpisodio>> {
  const url = podcastRssUrl();
  const res = await fetch(url, {
    next: { revalidate: 3600 },
    headers: { Accept: "application/rss+xml, application/xml, text/xml, */*" },
  });
  if (!res.ok) {
    throw new Error(`Feed RSS indisponível (${res.status})`);
  }
  const xml = await res.text();
  return parsePodcastRss(xml);
}

const mapaCacheado = unstable_cache(
  async () => {
    const mapa = await carregarMapaEpisodios();
    return Object.fromEntries(mapa.entries()) as Record<
      string,
      PodcastEpisodio
    >;
  },
  ["podcast-rss-episodios"],
  { revalidate: 3600 }
);

export async function buscarEpisodioPodcast(
  episodio: number | null | undefined
): Promise<PodcastEpisodio | null> {
  if (episodio == null || !Number.isFinite(episodio) || episodio <= 0) {
    return null;
  }
  try {
    const obj = await mapaCacheado();
    return obj[String(episodio)] ?? null;
  } catch {
    return null;
  }
}
