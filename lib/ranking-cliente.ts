import type { FonteNota, AlbumRanking, RankingPadrinhos } from "@/lib/ranking";

export const RANKING_CACHE_KEY = "cmm_ranking_payload";
export const RANKING_FILTROS_KEY = "cmm_ranking_filtros";
export const RANKING_CACHE_VERSAO = 1;

export type RankingCachePayload = {
  v: number;
  salvoEm: number;
  gerado_em?: string;
  albuns: AlbumRanking[];
  padrinhos: RankingPadrinhos;
};

export type FiltroRankingSalvo = {
  fonte?: FonteNota;
  ano?: number | null;
  genero?: string | null;
};

type MapaFiltros = Record<string, FiltroRankingSalvo>;

function storage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function fonteValida(v: unknown): v is FonteNota {
  return v === "podcast" || v === "padrinhos" || v === "ambos";
}

export function urlAlteraRanking(url: string): boolean {
  try {
    const path = url.startsWith("http")
      ? new URL(url).pathname
      : (url.split("?")[0] ?? url);
    return /\/api\/albuns\/[^/]+\/voto\/?$/.test(path);
  } catch {
    return /\/voto(?:\?|$)/.test(url);
  }
}

export function lerRankingCache(): RankingCachePayload | null {
  const store = storage();
  if (!store) return null;
  try {
    const bruto = store.getItem(RANKING_CACHE_KEY);
    if (!bruto) return null;
    const json = JSON.parse(bruto) as Partial<RankingCachePayload>;
    if (json.v !== RANKING_CACHE_VERSAO) return null;
    if (!Array.isArray(json.albuns) || json.albuns.length === 0) return null;
    if (!json.padrinhos || typeof json.padrinhos !== "object") return null;
    return {
      v: RANKING_CACHE_VERSAO,
      salvoEm: Number(json.salvoEm) || 0,
      gerado_em: typeof json.gerado_em === "string" ? json.gerado_em : undefined,
      albuns: json.albuns,
      padrinhos: json.padrinhos as RankingPadrinhos,
    };
  } catch {
    return null;
  }
}

export function gravarRankingCache(payload: {
  albuns: AlbumRanking[];
  padrinhos: RankingPadrinhos;
  gerado_em?: string;
}): void {
  const store = storage();
  if (!store) return;
  if (!Array.isArray(payload.albuns) || payload.albuns.length === 0) return;
  try {
    const gravado: RankingCachePayload = {
      v: RANKING_CACHE_VERSAO,
      salvoEm: Date.now(),
      gerado_em: payload.gerado_em,
      albuns: payload.albuns,
      padrinhos: payload.padrinhos,
    };
    store.setItem(RANKING_CACHE_KEY, JSON.stringify(gravado));
  } catch {
    /* quota ou modo privado */
  }
}

async function apagarRankingDoServiceWorker(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.includes("cmm-api"))
        .map(async (k) => {
          const cache = await caches.open(k);
          await cache.delete("/api/ranking");
        })
    );
  } catch {
    /* ignore */
  }
}

export async function limparRankingCache(): Promise<void> {
  const store = storage();
  try {
    store?.removeItem(RANKING_CACHE_KEY);
  } catch {
    /* ignore */
  }
  await apagarRankingDoServiceWorker();
}

function lerMapaFiltros(): MapaFiltros {
  const store = storage();
  if (!store) return {};
  try {
    const bruto = store.getItem(RANKING_FILTROS_KEY);
    if (!bruto) return {};
    const json = JSON.parse(bruto) as unknown;
    if (!json || typeof json !== "object") return {};
    return json as MapaFiltros;
  } catch {
    return {};
  }
}

export function lerFiltroRanking(chave: string): FiltroRankingSalvo | null {
  const item = lerMapaFiltros()[chave];
  if (!item || typeof item !== "object") return null;
  const saida: FiltroRankingSalvo = {};
  if (fonteValida(item.fonte)) saida.fonte = item.fonte;
  if (item.ano === null) saida.ano = null;
  else if (typeof item.ano === "number" && Number.isFinite(item.ano)) {
    saida.ano = item.ano;
  }
  if (item.genero === null) saida.genero = null;
  else if (typeof item.genero === "string" && item.genero.trim()) {
    saida.genero = item.genero.trim();
  }
  return Object.keys(saida).length ? saida : null;
}

export function gravarFiltroRanking(
  chave: string,
  filtro: FiltroRankingSalvo
): void {
  const store = storage();
  if (!store || !chave) return;
  try {
    const mapa = lerMapaFiltros();
    mapa[chave] = {
      ...mapa[chave],
      ...filtro,
    };
    store.setItem(RANKING_FILTROS_KEY, JSON.stringify(mapa));
  } catch {
    /* quota ou modo privado */
  }
}

export function fonteInicialRanking(
  chave: string,
  initial?: FonteNota
): FonteNota {
  if (initial) return initial;
  return lerFiltroRanking(chave)?.fonte ?? "podcast";
}

export function anoInicialRanking(
  chave: string,
  initial: number | null | undefined
): number | null {
  if (initial != null) return initial;
  const salvo = lerFiltroRanking(chave)?.ano;
  return salvo === undefined ? null : salvo;
}

export function generoInicialRanking(
  chave: string,
  initial: string | null | undefined
): string | null {
  if (initial) return initial;
  return lerFiltroRanking(chave)?.genero ?? null;
}
