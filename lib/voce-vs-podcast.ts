export const VS_PODCAST_MIN_NOTAS = 8;
export const VS_PODCAST_TOP_CONCORDAM = 5;
export const VS_PODCAST_TOP_DISCORDAM = 3;
/** Só entram em “discordam” se |Δ| ≥ este limiar (evita “discórdia” de 0,2). */
export const VS_PODCAST_MIN_DELTA_DISCORDAM = 1.5;
/** Só entram em “concordam” se |Δ| ≤ este teto (evita “bater” com Δ ≥ 1,5). */
export const VS_PODCAST_MAX_DELTA_CONCORDAM = 1;

export type ItemVsPodcast = {
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota_user: number;
  nota_podcast: number;
  /** sua − podcast (sinal importa na UI de discórdia). */
  delta: number;
  qtd_votos: number;
};

export type ComparacaoVsPodcast = {
  nNotas: number;
  nComparaveis: number;
  /** MAE |sua − podcast| nos álbuns comparáveis. */
  mae: number | null;
  /**
   * Afinidade de notas com o podcast: P = 1 − MAE/10, em 0–100.
   * Não confundir com o anel de compatibilidade social.
   */
  afinidadePercentual: number | null;
  faltam: number;
  pronto: boolean;
  concordam: ItemVsPodcast[];
  discordam: ItemVsPodcast[];
};

type AlbumJoin = {
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  ativo: boolean | null;
  nota_podcast: number | string | null;
  qtd_votos: number | string | null;
};

function asAlbum(raw: AlbumJoin | AlbumJoin[] | null): AlbumJoin | null {
  if (!raw) return null;
  return Array.isArray(raw) ? raw[0] ?? null : raw;
}

function num(v: number | string | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** P = 1 − MAE/10 → percentual 0–100. */
export function afinidadeDeMae(mae: number): number {
  const p = 1 - mae / 10;
  return Math.round(Math.min(1, Math.max(0, p)) * 100);
}

/** Pure: monta concordâncias / discórdias a partir das notas já filtradas. */
export function montarComparacaoVsPodcast(
  itens: ItemVsPodcast[],
  nNotasTotal: number,
  opts?: {
    minNotas?: number;
    topConcordam?: number;
    topDiscordam?: number;
    minDeltaDiscordam?: number;
    maxDeltaConcordam?: number;
  }
): ComparacaoVsPodcast {
  const minNotas = opts?.minNotas ?? VS_PODCAST_MIN_NOTAS;
  const topConcordam = opts?.topConcordam ?? VS_PODCAST_TOP_CONCORDAM;
  const topDiscordam = opts?.topDiscordam ?? VS_PODCAST_TOP_DISCORDAM;
  const minDeltaDiscordam =
    opts?.minDeltaDiscordam ?? VS_PODCAST_MIN_DELTA_DISCORDAM;
  const maxDeltaConcordam =
    opts?.maxDeltaConcordam ?? VS_PODCAST_MAX_DELTA_CONCORDAM;

  const comparaveis = [...itens].filter(
    (i) =>
      Number.isFinite(i.nota_user) &&
      Number.isFinite(i.nota_podcast) &&
      i.slug
  );

  const mae =
    comparaveis.length === 0
      ? null
      : comparaveis.reduce((s, i) => s + Math.abs(i.delta), 0) /
        comparaveis.length;

  const porAbsAsc = (a: ItemVsPodcast, b: ItemVsPodcast) => {
    const d = Math.abs(a.delta) - Math.abs(b.delta);
    if (d !== 0) return d;
    return b.qtd_votos - a.qtd_votos;
  };
  const porAbsDesc = (a: ItemVsPodcast, b: ItemVsPodcast) => {
    const d = Math.abs(b.delta) - Math.abs(a.delta);
    if (d !== 0) return d;
    return b.qtd_votos - a.qtd_votos;
  };

  // Discordam primeiro; concordam exclui o que já entrou em discordam.
  const discordam = comparaveis
    .filter((i) => Math.abs(i.delta) >= minDeltaDiscordam)
    .sort(porAbsDesc)
    .slice(0, topDiscordam);
  const discordamSlugs = new Set(discordam.map((i) => i.slug));

  const concordam = comparaveis
    .filter(
      (i) =>
        Math.abs(i.delta) <= maxDeltaConcordam && !discordamSlugs.has(i.slug)
    )
    .sort(porAbsAsc)
    .slice(0, topConcordam);

  const faltam = Math.max(0, minNotas - nNotasTotal);

  return {
    nNotas: nNotasTotal,
    nComparaveis: comparaveis.length,
    mae,
    afinidadePercentual: mae == null ? null : afinidadeDeMae(mae),
    faltam,
    pronto: nNotasTotal >= minNotas,
    concordam,
    discordam,
  };
}

/**
 * Carrega votos do padrinho com nota_podcast + qtd_votos (paginado).
 * Retorna null se o padrinho não existir / inativo.
 */
export async function carregarComparacaoVsPodcast(
  padrinhoId: string
): Promise<ComparacaoVsPodcast | null> {
  const { getSupabase } = await import("./supabase");
  const supabase = getSupabase();

  const { data: pad, error: padErr } = await supabase
    .from("padrinhos")
    .select("id, ativo")
    .eq("id", padrinhoId)
    .maybeSingle();
  if (padErr || !pad || pad.ativo === false) return null;

  const itens: ItemVsPodcast[] = [];
  let nNotas = 0;
  let from = 0;
  const pageSize = 1000;

  // qtd_votos vive em albuns_com_stats, não em albuns — não pedir no embed.
  for (;;) {
    const { data, error } = await supabase
      .from("votos")
      .select(
        "nota, albuns(slug, banda, album, capa_url, ativo, nota_podcast)"
      )
      .eq("padrinho_id", padrinhoId)
      .range(from, from + pageSize - 1);
    if (error) {
      console.error("[voce-vs-podcast] votos", error.message);
      break;
    }
    if (!data?.length) break;

    for (const row of data) {
      const al = asAlbum(
        row.albuns as AlbumJoin | AlbumJoin[] | null
      );
      if (!al?.slug || al.ativo === false) continue;
      nNotas += 1;
      const notaUser = num(row.nota as number | string);
      const notaPod = num(al.nota_podcast);
      if (notaUser == null || notaPod == null) continue;
      itens.push({
        slug: al.slug,
        banda: String(al.banda ?? ""),
        album: String(al.album ?? ""),
        capa_url: al.capa_url ?? null,
        nota_user: notaUser,
        nota_podcast: notaPod,
        delta: notaUser - notaPod,
        qtd_votos: 0,
      });
    }

    if (data.length < pageSize) break;
    from += pageSize;
  }

  // Desempate por popularidade: qtd_votos da view de stats.
  if (itens.length) {
    const qtdPorSlug = new Map<string, number>();
    const slugs = [...new Set(itens.map((i) => i.slug))];
    for (let i = 0; i < slugs.length; i += 200) {
      const fatia = slugs.slice(i, i + 200);
      const { data, error } = await supabase
        .from("albuns_com_stats")
        .select("slug, qtd_votos")
        .in("slug", fatia);
      if (error || !data) continue;
      for (const row of data) {
        qtdPorSlug.set(String(row.slug), num(row.qtd_votos) ?? 0);
      }
    }
    for (const item of itens) {
      item.qtd_votos = qtdPorSlug.get(item.slug) ?? 0;
    }
  }

  return montarComparacaoVsPodcast(itens, nNotas);
}

export function formatarNotaMeio(n: number): string {
  const r = Math.round(n * 2) / 2;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}
