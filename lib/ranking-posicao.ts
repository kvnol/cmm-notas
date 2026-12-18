import { getSupabase } from "@/lib/supabase";

/** Mesmo piso do ranking / notificações de movimento. */
export const MIN_VOTOS_RANKING_GERAL = 5;

export type PosicaoRankingItem = {
  chave: string;
  /** Texto curto para UI/notificação: "geral", "de 1986", "de Thrash". */
  rotulo: string;
  posicao: number;
  total: number;
};

export function ordenarAlbunsPorMediaDesc<
  T extends { id: string; media_padrinhos?: number | string | null },
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const da = Number(a.media_padrinhos ?? 0);
    const db = Number(b.media_padrinhos ?? 0);
    return db - da;
  });
}

/**
 * Posição 1-based no recorte (média padrinhos desc).
 * Geral exige ≥ MIN_VOTOS_RANKING_GERAL votos.
 */
export function posicaoNoRecorteLocal(
  ordenados: { id: string }[],
  albumId: string
): { posicao: number; total: number } | null {
  const idx = ordenados.findIndex((a) => a.id === albumId);
  if (idx < 0) return null;
  return { posicao: idx + 1, total: ordenados.length };
}

async function carregarRecorte(
  recorteCampo: "ano" | "genero" | "geral",
  valor: string | number | null
): Promise<{ id: string; media_padrinhos?: number | string | null }[]> {
  const supabase = getSupabase();
  let query = supabase
    .from("albuns_com_stats")
    .select("id, media_padrinhos, qtd_votos")
    .eq("ativo", true)
    .not("media_padrinhos", "is", null);
  if (recorteCampo === "ano") {
    query = query.eq("ano", valor);
  } else if (recorteCampo === "genero") {
    query = query.contains("generos", [String(valor)]);
  } else {
    query = query.gte("qtd_votos", MIN_VOTOS_RANKING_GERAL);
  }
  let { data, error } = await query;
  if (error && recorteCampo === "genero") {
    const fallback = await supabase
      .from("albuns_com_stats")
      .select("id, media_padrinhos, qtd_votos")
      .eq("ativo", true)
      .not("media_padrinhos", "is", null)
      .eq("genero", valor);
    data = fallback.data;
    error = fallback.error;
  }
  if (error || !data?.length) return [];
  return ordenarAlbunsPorMediaDesc(data);
}

export async function posicaoNoRecorte(
  recorteCampo: "ano" | "genero" | "geral",
  valor: string | number | null,
  albumId: string
): Promise<number | null> {
  const ordenados = await carregarRecorte(recorteCampo, valor);
  return posicaoNoRecorteLocal(ordenados, albumId)?.posicao ?? null;
}

/** Recortes usados nas notificações e na legenda do álbum. */
export async function calcularPosicoesRankingAlbum(opts: {
  albumId: string;
  ano: number | null;
  genero: string | null;
}): Promise<PosicaoRankingItem[]> {
  const out: PosicaoRankingItem[] = [];

  const geral = await carregarRecorte("geral", null);
  const pGeral = posicaoNoRecorteLocal(geral, opts.albumId);
  if (pGeral) {
    out.push({
      chave: "geral",
      rotulo: "geral",
      posicao: pGeral.posicao,
      total: pGeral.total,
    });
  }

  if (opts.ano) {
    const porAno = await carregarRecorte("ano", opts.ano);
    const p = posicaoNoRecorteLocal(porAno, opts.albumId);
    if (p) {
      out.push({
        chave: `ano:${opts.ano}`,
        rotulo: `de ${opts.ano}`,
        posicao: p.posicao,
        total: p.total,
      });
    }
  }

  const genero = opts.genero?.trim() || null;
  if (genero) {
    const porGen = await carregarRecorte("genero", genero);
    const p = posicaoNoRecorteLocal(porGen, opts.albumId);
    if (p) {
      out.push({
        chave: `genero:${genero}`,
        rotulo: `de ${genero}`,
        posicao: p.posicao,
        total: p.total,
      });
    }
  }

  return out;
}

/** Um recorte: "12º no geral" / "3º em 1986". */
export function formatarPosicaoRankingItem(
  i: Pick<PosicaoRankingItem, "rotulo" | "posicao">
): string {
  if (i.rotulo === "geral") return `${i.posicao}º no geral`;
  const em = i.rotulo.replace(/^de\s+/, "em ");
  return `${i.posicao}º ${em}`;
}

/** Máx. de ticks visíveis num salto grande (ex.: 80→3). */
const RANKING_ANIM_MAX_TICKS = 22;

/**
 * Sequência de posições de `de` até `para` (destino incluso).
 * Saltos curtos passam por cada número; saltos longos amostram de forma uniforme.
 */
export function passosAnimacaoRanking(de: number, para: number): number[] {
  if (!Number.isFinite(de) || !Number.isFinite(para) || de === para) {
    return [para];
  }
  const delta = para - de;
  const abs = Math.abs(delta);
  const dir = delta > 0 ? 1 : -1;

  if (abs <= RANKING_ANIM_MAX_TICKS) {
    const out: number[] = [];
    for (let i = 1; i <= abs; i++) out.push(de + dir * i);
    return out;
  }

  const out: number[] = [];
  let prev = de;
  for (let i = 1; i <= RANKING_ANIM_MAX_TICKS; i++) {
    const n = Math.round(de + (delta * i) / RANKING_ANIM_MAX_TICKS);
    if (n !== prev) {
      out.push(n);
      prev = n;
    }
  }
  if (out[out.length - 1] !== para) out.push(para);
  return out;
}

/** Legenda compacta: "12º no geral · 3º em 1986". */
export function formatarLegendaPosicoes(
  itens: PosicaoRankingItem[]
): string | null {
  if (!itens.length) return null;
  return itens.map(formatarPosicaoRankingItem).join(" · ");
}

/** Deep-link da notificação de movimento → álbum com highlight. */
export function hrefNotificacaoRanking(opts: {
  slug: string;
  chave: string;
  antes: number;
  depois: number;
}): string {
  const q = new URLSearchParams({
    rk: opts.chave,
    rk_de: String(opts.antes),
    rk_para: String(opts.depois),
  });
  return `/album/${encodeURIComponent(opts.slug)}?${q.toString()}`;
}

/**
 * Deep-link da legenda do álbum → página de ranking no bloco certo
 * (geral / ano / gênero), com o álbum destacado.
 * `chave`: "geral" | "ano:1986" | "genero:Thrash".
 */
export function hrefPaginaRanking(opts: {
  chave: string;
  slug: string;
}): string {
  const q = new URLSearchParams({ album: opts.slug });
  if (opts.chave === "geral") {
    q.set("rk", "geral");
  } else if (opts.chave.startsWith("ano:")) {
    q.set("rk", "ano");
    q.set("ano", opts.chave.slice(4));
  } else if (opts.chave.startsWith("genero:")) {
    q.set("rk", "genero");
    q.set("genero", opts.chave.slice(7));
  } else {
    q.set("rk", "geral");
  }
  return `/ranking?${q.toString()}`;
}

/**
 * Posição de origem guardada no href (`rk_de`).
 * Em substituições sucessivas, preserva o baseline da 1ª notificação da sequência.
 */
export function baselineRankingDeHref(
  href: string,
  fallback: number
): number {
  try {
    const u = new URL(href, "https://local.invalid");
    const de = Number(u.searchParams.get("rk_de"));
    if (Number.isFinite(de) && de > 0) return de;
  } catch {
    /* */
  }
  return fallback;
}
