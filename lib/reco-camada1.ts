import { formatarNotaMeio } from "./voce-vs-podcast";

export const RECO_MIN_VOTOS = 5;
export const RECO_PRIOR_M = 5;
export const RECO_LIST_SIZE = 12;
export const RECO_RANDOM_POOL = 30;
export const RECO_MID_VOLUME = 3;
export const RECO_MIN_NOTAS_USER = 8;

export type AlbumRecoInput = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota_podcast: number | null;
  media_padrinhos: number | null;
  qtd_votos: number;
};

export type ItemReco = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota_podcast: number | null;
  /** Média crua da galera (mesmo formato do catálogo, 1 casa). */
  media_padrinhos: number;
  /** Score suavizado usado só para ordenar (não exibir como “galera”). */
  score: number;
  qtd_votos: number;
  /** 0–10; arredondamento na exibição depende de nNotasUser. */
  predicao: number | null;
  predicao_texto: string | null;
  posicao: number;
};

/** Texto da previsão: 8–15 notas → inteiro; 16+ → meio ponto. */
export function textoPredicao(
  predicao: number,
  nNotasUser: number
): string {
  if (nNotasUser <= 15) {
    const n = Math.round(Math.min(10, Math.max(0, predicao)));
    return `você deve gostar: ~${n}`;
  }
  return `você deve gostar: ~${formatarNotaMeio(predicao)}`;
}

export type ListaReco = {
  itens: ItemReco[];
  /** Top 30 por score (antes da diversidade na lista curta) — pool do Random. */
  poolRandom: { slug: string; posicao: number }[];
  nNotasUser: number;
  elegivel: boolean;
};

export function mediaSuavizada(
  media: number,
  qtd: number,
  globalMean: number,
  priorM = RECO_PRIOR_M
): number {
  return (qtd * media + priorM * globalMean) / (qtd + priorM);
}

/**
 * Mesma fórmula do leave-one-out (`user_bias_podcast`):
 * vies = mediaUser + (mediaAlbum − globalMean); pred = (vies + podcast) / 2.
 * Resultado limitado a 0–10; arredondamento a 0,5 fica na exibição.
 */
export function predicaoUserBiasPodcast(
  mediaUser: number,
  mediaAlbum: number,
  globalMean: number,
  notaPodcast: number
): number {
  const vies = mediaUser + (mediaAlbum - globalMean);
  const raw = (vies + notaPodcast) / 2;
  return Math.min(10, Math.max(0, raw));
}

/** Global mean ≈ média ponderada das médias do catálogo. */
export function mediaGlobalDeAlbuns(
  albuns: { media_padrinhos: number | null; qtd_votos: number }[]
): number {
  let s = 0;
  let n = 0;
  for (const a of albuns) {
    if (a.media_padrinhos == null || a.qtd_votos <= 0) continue;
    s += a.media_padrinhos * a.qtd_votos;
    n += a.qtd_votos;
  }
  return n > 0 ? s / n : 7;
}

/**
 * Ordena candidatos pela média da galera suavizada; aplica diversidade
 * (2–3 de volume médio) na lista exibida.
 */
export function montarListaReco(opts: {
  albuns: AlbumRecoInput[];
  votadosIds: Set<string>;
  semInteresseIds: Set<string>;
  mediaUser: number | null;
  nNotasUser: number;
  listSize?: number;
  randomPool?: number;
  midVolume?: number;
  minVotos?: number;
}): ListaReco {
  const listSize = opts.listSize ?? RECO_LIST_SIZE;
  const randomPool = opts.randomPool ?? RECO_RANDOM_POOL;
  const midVolume = opts.midVolume ?? RECO_MID_VOLUME;
  const minVotos = opts.minVotos ?? RECO_MIN_VOTOS;
  const elegivel = opts.nNotasUser >= RECO_MIN_NOTAS_USER;

  if (!elegivel) {
    return { itens: [], poolRandom: [], nNotasUser: opts.nNotasUser, elegivel };
  }

  const globalMean = mediaGlobalDeAlbuns(opts.albuns);

  const candidatos = opts.albuns
    .filter(
      (a) =>
        a.qtd_votos >= minVotos &&
        a.media_padrinhos != null &&
        !opts.votadosIds.has(a.id) &&
        !opts.semInteresseIds.has(a.id)
    )
    .map((a) => {
      const media = a.media_padrinhos!;
      const score = mediaSuavizada(media, a.qtd_votos, globalMean);
      let predicao: number | null = null;
      if (
        opts.mediaUser != null &&
        a.nota_podcast != null &&
        Number.isFinite(a.nota_podcast)
      ) {
        predicao = predicaoUserBiasPodcast(
          opts.mediaUser,
          media,
          globalMean,
          a.nota_podcast
        );
      }
      return {
        id: a.id,
        slug: a.slug,
        banda: a.banda,
        album: a.album,
        capa_url: a.capa_url,
        nota_podcast: a.nota_podcast,
        media_padrinhos: media,
        qtd_votos: a.qtd_votos,
        score,
        predicao,
        predicao_texto:
          predicao != null
            ? textoPredicao(predicao, opts.nNotasUser)
            : null,
      };
    })
    .sort((a, b) => {
      const d = b.score - a.score;
      if (d !== 0) return d;
      return b.qtd_votos - a.qtd_votos;
    });

  const poolRandom = candidatos.slice(0, randomPool).map((c, i) => ({
    slug: c.slug,
    posicao: i + 1,
  }));

  /**
   * Diversidade (só na lista exibida, não no pool Random):
   * - Percentil 30–70 de qtd_votos entre os **elegíveis** (≥ minVotos, não votados).
   * - Alvo: até `midVolume` (2–3) desses no top `listSize`.
   * - Se faltam: troca os últimos slots de hits por mids ainda fora da lista.
   * - Se o pool mid é menor que o alvo: fica com o que houver (sem inventar).
   * - Depois reordena por score (a ordem estrita da média não é garantida).
   */
  const qs = [...candidatos].map((c) => c.qtd_votos).sort((a, b) => a - b);
  const p30 = qs.length ? qs[Math.floor((qs.length - 1) * 0.3)]! : 0;
  const p70 = qs.length ? qs[Math.floor((qs.length - 1) * 0.7)]! : Infinity;
  const midCands = candidatos.filter(
    (c) => c.qtd_votos >= p30 && c.qtd_votos <= p70
  );
  const midSet = new Set(midCands.map((c) => c.slug));
  const alvoMid = Math.min(midVolume, midCands.length);

  const escolhidos: typeof candidatos = [];
  const usados = new Set<string>();
  for (const c of candidatos) {
    if (escolhidos.length >= listSize) break;
    escolhidos.push(c);
    usados.add(c.slug);
  }

  let midInseridos = escolhidos.filter((c) => midSet.has(c.slug)).length;
  if (midInseridos < alvoMid) {
    for (const c of midCands) {
      if (midInseridos >= alvoMid) break;
      if (usados.has(c.slug)) continue;
      const idx = [...escolhidos]
        .map((x, i) => ({ x, i }))
        .reverse()
        .find((e) => !midSet.has(e.x.slug))?.i;
      if (idx == null) break;
      usados.delete(escolhidos[idx]!.slug);
      escolhidos[idx] = c;
      usados.add(c.slug);
      midInseridos += 1;
    }
    escolhidos.sort((a, b) => b.score - a.score);
  }

  const itens: ItemReco[] = escolhidos.slice(0, listSize).map((c, i) => ({
    ...c,
    posicao: i + 1,
  }));

  return {
    itens,
    poolRandom,
    nNotasUser: opts.nNotasUser,
    elegivel: true,
  };
}

export async function carregarListaReco(
  padrinhoId: string
): Promise<ListaReco> {
  const { getSupabase } = await import("./supabase");
  const supabase = getSupabase();

  const albuns: AlbumRecoInput[] = [];
  {
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const { data, error } = await supabase
        .from("albuns_com_stats")
        .select(
          "id, slug, banda, album, capa_url, nota_podcast, media_padrinhos, qtd_votos"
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
        });
      }
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  const votadosIds = new Set<string>();
  let somaNotas = 0;
  let nNotas = 0;
  {
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const { data, error } = await supabase
        .from("votos")
        .select("album_id, nota")
        .eq("padrinho_id", padrinhoId)
        .range(from, from + pageSize - 1);
      if (error || !data?.length) break;
      for (const v of data) {
        votadosIds.add(String(v.album_id));
        const nota = Number(v.nota);
        if (Number.isFinite(nota)) {
          somaNotas += nota;
          nNotas += 1;
        }
      }
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  const semInteresseIds = new Set<string>();
  {
    const { data, error } = await supabase
      .from("reco_sem_interesse")
      .select("album_id")
      .eq("padrinho_id", padrinhoId);
    // Tabela pode ainda não existir até rodar a migration.
    if (!error && data) {
      for (const r of data) semInteresseIds.add(String(r.album_id));
    }
  }

  return montarListaReco({
    albuns,
    votadosIds,
    semInteresseIds,
    mediaUser: nNotas > 0 ? somaNotas / nNotas : null,
    nNotasUser: nNotas,
  });
}
