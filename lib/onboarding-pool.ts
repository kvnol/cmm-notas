export const ONBOARDING_META_NOTAS = 8;

export type AlbumOnboardingInput = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota_podcast: number | null;
  media_padrinhos: number | null;
  qtd_votos: number;
  episodio: number | null;
};

export type SugestaoOnboarding = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota_podcast: number | null;
  media_padrinhos: number | null;
  qtd_votos: number;
  motivo_pool: "popular" | "medio" | "recente";
};

/**
 * Pool ~2/3 muito votados + ~1/3 volume médio (p30–p70).
 * Exclui votados e “não conheço”. Preferência: popularidade, não episódio novo.
 */
export function montarPoolOnboarding(opts: {
  albuns: AlbumOnboardingInput[];
  excluirIds: Set<string>;
  excluirSlugs?: Set<string>;
  limite?: number;
}): SugestaoOnboarding[] {
  const limite = opts.limite ?? 40;
  const elegiveis = opts.albuns
    .filter(
      (a) =>
        !opts.excluirIds.has(a.id) &&
        !(opts.excluirSlugs?.has(a.slug) ?? false) &&
        a.capa_url &&
        a.nota_podcast != null &&
        a.qtd_votos > 0
    )
    .sort((a, b) => {
      const v = b.qtd_votos - a.qtd_votos;
      if (v !== 0) return v;
      return (b.episodio ?? 0) - (a.episodio ?? 0);
    });

  if (!elegiveis.length) return [];

  const qs = elegiveis.map((a) => a.qtd_votos).sort((a, b) => a - b);
  const p30 = qs[Math.floor((qs.length - 1) * 0.3)] ?? 0;
  const p70 = qs[Math.floor((qs.length - 1) * 0.7)] ?? Infinity;

  const populares = elegiveis.slice(0, Math.max(8, Math.ceil(elegiveis.length / 3)));
  const medios = elegiveis.filter(
    (a) =>
      a.qtd_votos >= p30 &&
      a.qtd_votos <= p70 &&
      !populares.some((p) => p.id === a.id)
  );

  const nPop = Math.ceil(limite * (2 / 3));
  const nMed = Math.floor(limite * (1 / 3));
  const escolhidos: AlbumOnboardingInput[] = [];
  const usados = new Set<string>();

  for (const a of populares) {
    if (escolhidos.length >= nPop) break;
    escolhidos.push(a);
    usados.add(a.id);
  }
  let midCount = 0;
  for (const a of medios) {
    if (midCount >= nMed) break;
    if (usados.has(a.id)) continue;
    if (escolhidos.length >= limite) break;
    escolhidos.push(a);
    usados.add(a.id);
    midCount += 1;
  }
  // completa com o restante popular / elegível
  for (const a of elegiveis) {
    if (escolhidos.length >= limite) break;
    if (usados.has(a.id)) continue;
    escolhidos.push(a);
    usados.add(a.id);
  }

  const popIds = new Set(populares.map((p) => p.id));
  const medIds = new Set(medios.map((m) => m.id));

  return escolhidos.map((a) => ({
    id: a.id,
    slug: a.slug,
    banda: a.banda,
    album: a.album,
    capa_url: a.capa_url,
    nota_podcast: a.nota_podcast,
    media_padrinhos: a.media_padrinhos,
    qtd_votos: a.qtd_votos,
    motivo_pool: popIds.has(a.id)
      ? "popular"
      : medIds.has(a.id)
        ? "medio"
        : "recente",
  }));
}

export async function carregarSugestoesOnboarding(
  padrinhoId: string,
  opts?: { excetoSlugs?: string[]; limite?: number }
): Promise<{
  nNotas: number;
  faltam: number;
  pronto: boolean;
  sugestoes: SugestaoOnboarding[];
}> {
  const { getSupabase } = await import("./supabase");
  const supabase = getSupabase();

  const albuns: AlbumOnboardingInput[] = [];
  {
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const { data, error } = await supabase
        .from("albuns_com_stats")
        .select(
          "id, slug, banda, album, capa_url, nota_podcast, media_padrinhos, qtd_votos, episodio"
        )
        .eq("ativo", true)
        .range(from, from + pageSize - 1);
      if (error || !data?.length) break;
      for (const row of data) {
        albuns.push({
          id: String(row.id),
          slug: String(row.slug),
          banda: String(row.banda ?? ""),
          album: String(row.album ?? ""),
          capa_url: (row.capa_url as string | null) ?? null,
          nota_podcast:
            row.nota_podcast == null ? null : Number(row.nota_podcast),
          media_padrinhos:
            row.media_padrinhos == null ? null : Number(row.media_padrinhos),
          qtd_votos: Number(row.qtd_votos) || 0,
          episodio: row.episodio == null ? null : Number(row.episodio),
        });
      }
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  const votados = new Set<string>();
  let nNotas = 0;
  {
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const { data, error } = await supabase
        .from("votos")
        .select("album_id")
        .eq("padrinho_id", padrinhoId)
        .range(from, from + pageSize - 1);
      if (error || !data?.length) break;
      for (const v of data) {
        votados.add(String(v.album_id));
        nNotas += 1;
      }
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  const sugestoes = montarPoolOnboarding({
    albuns,
    excluirIds: votados,
    excluirSlugs: new Set(opts?.excetoSlugs ?? []),
    limite: opts?.limite ?? 40,
  });

  return {
    nNotas,
    faltam: Math.max(0, ONBOARDING_META_NOTAS - nNotas),
    pronto: nNotas >= ONBOARDING_META_NOTAS,
    sugestoes,
  };
}
