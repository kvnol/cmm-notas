export type FonteNota = "podcast" | "padrinhos" | "ambos";

export type AlbumRanking = {
  id: string;
  slug: string;
  banda: string;
  album: string;
  episodio: number | null;
  capa_url: string | null;
  nota_podcast: number;
  media_padrinhos: number | null;
  qtd_votos: number;
  ano: number | null;
  /** @deprecated use generos — mantido como primeiro da lista */
  genero: string | null;
  generos: string[];
};

export type ContagemItem = {
  chave: string;
  qtd: number;
};

export type PadrinhoRanking = {
  id: string;
  nome: string;
  qtd: number;
  media: number;
  nickname?: string | null;
};

export type VotoPadrinho = {
  padrinho_id: string;
  nome: string;
  nota: number;
};

export type RankingPadrinhos = {
  mais_notas: PadrinhoRanking[];
  maiores_medias: PadrinhoRanking[];
  menores_medias: PadrinhoRanking[];
};

export type RankingPayload = {
  fonte: FonteNota;
  nota_10: AlbumRanking[];
  quase_10: AlbumRanking[];
  medias_baixas: AlbumRanking[];
  bandas: ContagemItem[];
  generos: ContagemItem[];
  anos: ContagemItem[];
};

const MEDIA_ALTA_MIN = 7; // médias > 7
const MEDIA_BAIXA_MAX = 6.9; // médias < 6,9

/** Mínimo de votos para top por média / divergência podcast × padrinhos. */
export const MIN_VOTOS_TOP_MEDIA = 5;
/** Mínimo de notas para entrar em maiores/menores médias de padrinho. */
export const MIN_NOTAS_MEDIA_PADRINHO = 10;

const QUASE_10 = 9.9;
const BAIXA_MAX = 4; // escala 0–10 (equivalente ~40/100 do 99Vidas)

function notaPodcast(a: AlbumRanking) {
  return Number(a.nota_podcast);
}

function notaPadrinhos(a: AlbumRanking) {
  return a.media_padrinhos == null ? null : Number(a.media_padrinhos);
}

/** Distância absoluta entre nota do podcast e média dos padrinhos. */
export function distanciaPodcastPadrinhos(a: AlbumRanking): number | null {
  const d = notaPadrinhos(a);
  if (d == null) return null;
  return Math.round(Math.abs(notaPodcast(a) - d) * 10) / 10;
}

/** Se o álbum entra no bloco, conforme a fonte escolhida. */
export function qualificaNota10(a: AlbumRanking, fonte: FonteNota): boolean {
  const p = notaPodcast(a);
  const d = notaPadrinhos(a);
  if (fonte === "podcast") return p === 10;
  if (fonte === "padrinhos") return d === 10;
  return p === 10 || d === 10;
}

export function qualificaQuase10(a: AlbumRanking, fonte: FonteNota): boolean {
  // numeric(3,1): compara em décimos para evitar ruído de float
  const check = (n: number | null) =>
    n != null && Math.round(n * 10) === Math.round(QUASE_10 * 10);
  const p = notaPodcast(a);
  const d = notaPadrinhos(a);
  if (fonte === "podcast") return check(p);
  if (fonte === "padrinhos") return check(d);
  return check(p) || check(d);
}

export function qualificaMediaBaixa(a: AlbumRanking, fonte: FonteNota): boolean {
  const check = (n: number | null) => n != null && n < BAIXA_MAX;
  const p = notaPodcast(a);
  const d = notaPadrinhos(a);
  if (fonte === "podcast") return check(p);
  if (fonte === "padrinhos") return check(d);
  return check(p) || check(d);
}

function sortPorNotaDesc(
  list: AlbumRanking[],
  fonte: FonteNota
): AlbumRanking[] {
  return [...list].sort((a, b) => {
    const score = (x: AlbumRanking) => {
      const p = notaPodcast(x);
      const d = notaPadrinhos(x);
      if (fonte === "padrinhos") return d ?? -1;
      if (fonte === "ambos") return Math.max(p, d ?? -1);
      return p;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (b.episodio ?? 0) - (a.episodio ?? 0);
  });
}

function sortPorNotaAsc(
  list: AlbumRanking[],
  fonte: FonteNota
): AlbumRanking[] {
  return [...list].sort((a, b) => {
    const score = (x: AlbumRanking) => {
      const p = notaPodcast(x);
      const d = notaPadrinhos(x);
      if (fonte === "padrinhos") return d ?? 99;
      if (fonte === "ambos") {
        const vals = [p, d].filter((n): n is number => n != null);
        return vals.length ? Math.min(...vals) : 99;
      }
      return p;
    };
    const diff = score(a) - score(b);
    if (diff !== 0) return diff;
    return (b.episodio ?? 0) - (a.episodio ?? 0);
  });
}

export function contar(
  valores: Array<string | number | null | undefined>
): ContagemItem[] {
  const map = new Map<string, number>();
  for (const v of valores) {
    if (v == null || v === "") continue;
    const chave = String(v);
    map.set(chave, (map.get(chave) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([chave, qtd]) => ({ chave, qtd }))
    .sort((a, b) => b.qtd - a.qtd || a.chave.localeCompare(b.chave, "pt-BR"));
}

export function listarNota10(albuns: AlbumRanking[], fonte: FonteNota) {
  return sortPorNotaDesc(
    albuns.filter((a) => qualificaNota10(a, fonte)),
    fonte
  );
}

export function listarQuase10(albuns: AlbumRanking[], fonte: FonteNota) {
  return sortPorNotaDesc(
    albuns.filter((a) => qualificaQuase10(a, fonte)),
    fonte
  );
}

export function listarMediasBaixas(albuns: AlbumRanking[], fonte: FonteNota) {
  return sortPorNotaAsc(
    albuns.filter((a) => qualificaMediaBaixa(a, fonte)),
    fonte
  );
}

/** Top álbuns pela média dos padrinhos, só com amostra mínima. */
export function listarTopMediaPadrinhos(
  albuns: AlbumRanking[],
  minVotos = MIN_VOTOS_TOP_MEDIA
): AlbumRanking[] {
  return [...albuns]
    .filter(
      (a) => notaPadrinhos(a) != null && Number(a.qtd_votos) >= minVotos
    )
    .sort((a, b) => {
      const da = notaPadrinhos(a) ?? -1;
      const db = notaPadrinhos(b) ?? -1;
      if (db !== da) return db - da;
      const v = Number(b.qtd_votos) - Number(a.qtd_votos);
      if (v !== 0) return v;
      return (b.episodio ?? 0) - (a.episodio ?? 0);
    });
}

/** Álbuns com mais votos de padrinhos. */
export function listarMaisVotados(albuns: AlbumRanking[]): AlbumRanking[] {
  return [...albuns]
    .filter((a) => Number(a.qtd_votos) > 0)
    .sort((a, b) => {
      const v = Number(b.qtd_votos) - Number(a.qtd_votos);
      if (v !== 0) return v;
      const da = notaPadrinhos(a) ?? -1;
      const db = notaPadrinhos(b) ?? -1;
      if (db !== da) return db - da;
      return (b.episodio ?? 0) - (a.episodio ?? 0);
    });
}

/** Maior distância entre nota do podcast e média dos padrinhos. */
export function listarMaiorDivergencia(
  albuns: AlbumRanking[],
  minVotos = MIN_VOTOS_TOP_MEDIA
): AlbumRanking[] {
  return [...albuns]
    .filter(
      (a) =>
        distanciaPodcastPadrinhos(a) != null &&
        Number(a.qtd_votos) >= minVotos
    )
    .sort((a, b) => {
      const da = distanciaPodcastPadrinhos(a) ?? 0;
      const db = distanciaPodcastPadrinhos(b) ?? 0;
      if (db !== da) return db - da;
      const v = Number(b.qtd_votos) - Number(a.qtd_votos);
      if (v !== 0) return v;
      return (b.episodio ?? 0) - (a.episodio ?? 0);
    });
}

export type MediaGrupoRanking = {
  chave: string;
  rotulo: string;
  media: number;
  qtd: number;
  /** Só para álbuns. */
  slug?: string;
  capa_url?: string | null;
};

function arredondarMedia(soma: number, qtd: number): number {
  return Math.round((soma / qtd) * 10) / 10;
}

function filtrarPorAno(
  albuns: AlbumRanking[],
  ano: number | null
): AlbumRanking[] {
  if (ano == null) return albuns;
  return albuns.filter((a) => a.ano === ano);
}

function albumTemGenero(a: AlbumRanking, genero: string): boolean {
  const alvo = genero.trim().toLowerCase();
  if (!alvo) return false;
  if ((a.generos ?? []).some((g) => g.trim().toLowerCase() === alvo)) {
    return true;
  }
  return (a.genero ?? "").trim().toLowerCase() === alvo;
}

function filtrarPorGenero(
  albuns: AlbumRanking[],
  genero: string | null
): AlbumRanking[] {
  if (genero == null || !genero.trim()) return albuns;
  return albuns.filter((a) => albumTemGenero(a, genero));
}

/** Álbuns com melhores médias, por fonte (podcast / padrinhos), ano e/ou gênero. */
export function listarAlbunsMelhoresMedias(
  albuns: AlbumRanking[],
  ano: number | null = null,
  fonte: FonteNota = "padrinhos",
  /** Em padrinhos: mínimo de votos (1 = qualquer álbum já votado). */
  minVotos = 1,
  genero: string | null = null
): MediaGrupoRanking[] {
  const lista = filtrarPorGenero(filtrarPorAno(albuns, ano), genero);

  if (fonte === "podcast") {
    return [...lista]
      .filter((a) => Number.isFinite(notaPodcast(a)))
      .sort((a, b) => {
        const diff = notaPodcast(b) - notaPodcast(a);
        if (diff !== 0) return diff;
        return (b.episodio ?? 0) - (a.episodio ?? 0);
      })
      .map((a) => ({
        chave: a.id,
        rotulo: `${a.banda} — ${a.album}`,
        media: notaPodcast(a),
        qtd: a.episodio ?? 0,
        slug: a.slug,
        capa_url: a.capa_url,
      }));
  }

  return listarTopMediaPadrinhos(lista, minVotos).map((a) => ({
    chave: a.id,
    rotulo: `${a.banda} — ${a.album}`,
    media: notaPadrinhos(a) ?? 0,
    qtd: Number(a.qtd_votos),
    slug: a.slug,
    capa_url: a.capa_url,
  }));
}

/**
 * Contribuição de um álbum para a média da banda, conforme a fonte.
 * - podcast: nota do podcast (peso 1)
 * - padrinhos: média dos padrinhos ponderada pelos votos
 * - ambos: média aritmética podcast × padrinhos, ponderada pelos votos
 */
function contribuicaoBanda(
  a: AlbumRanking,
  fonte: FonteNota,
  minVotosAlbum: number
): { media: number; peso: number } | null {
  const podcast = notaPodcast(a);
  const padrinhos = notaPadrinhos(a);
  const votos = Number(a.qtd_votos);

  if (fonte === "podcast") {
    if (!Number.isFinite(podcast)) return null;
    return { media: podcast, peso: 1 };
  }

  if (fonte === "padrinhos") {
    if (padrinhos == null || votos < minVotosAlbum) return null;
    return { media: padrinhos, peso: Math.max(votos, 1) };
  }

  // ambos
  if (padrinhos == null || votos < minVotosAlbum) return null;
  if (!Number.isFinite(podcast)) return null;
  return { media: (podcast + padrinhos) / 2, peso: Math.max(votos, 1) };
}

/**
 * Bandas com melhores médias, com filtro de ano e fonte
 * (podcast / padrinhos).
 */
export function listarBandasMelhoresMedias(
  albuns: AlbumRanking[],
  ano: number | null = null,
  fonte: FonteNota = "padrinhos",
  /** Em padrinhos: mínimo de votos por álbum (1 = qualquer álbum já votado). */
  minVotosAlbum = 1
): MediaGrupoRanking[] {
  const map = new Map<
    string,
    { somaPeso: number; peso: number; albuns: number }
  >();
  for (const a of filtrarPorAno(albuns, ano)) {
    const contrib = contribuicaoBanda(a, fonte, minVotosAlbum);
    if (!contrib) continue;
    const banda = a.banda.trim();
    if (!banda) continue;
    const atual = map.get(banda) ?? { somaPeso: 0, peso: 0, albuns: 0 };
    atual.somaPeso += contrib.media * contrib.peso;
    atual.peso += contrib.peso;
    atual.albuns += 1;
    map.set(banda, atual);
  }
  return [...map.entries()]
    .map(([banda, v]) => ({
      chave: banda,
      rotulo: banda,
      media: arredondarMedia(v.somaPeso, v.peso),
      qtd: v.albuns,
    }))
    .sort(
      (a, b) =>
        b.media - a.media ||
        b.qtd - a.qtd ||
        a.rotulo.localeCompare(b.rotulo, "pt-BR")
    );
}

/** Anos presentes no catálogo (desc), para filtros do ranking. */
export function listarAnosDisponiveis(albuns: AlbumRanking[]): number[] {
  const set = new Set<number>();
  for (const a of albuns) {
    if (a.ano != null && Number.isFinite(a.ano)) set.add(a.ano);
  }
  return [...set].sort((a, b) => b - a);
}

/** Gêneros presentes no catálogo (A–Z), para filtros do ranking. */
export function listarGenerosDisponiveis(albuns: AlbumRanking[]): string[] {
  const set = new Set<string>();
  for (const a of albuns) {
    for (const g of a.generos ?? []) {
      const t = g.trim();
      if (t) set.add(t);
    }
    const legado = a.genero?.trim();
    if (legado) set.add(legado);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function montarRanking(
  albuns: AlbumRanking[],
  fonte: FonteNota
): RankingPayload {
  return {
    fonte,
    nota_10: listarNota10(albuns, fonte),
    quase_10: listarQuase10(albuns, fonte),
    medias_baixas: listarMediasBaixas(albuns, fonte),
    bandas: contar(albuns.map((a) => a.banda.trim())),
    generos: contar(albuns.flatMap((a) => a.generos)),
    anos: contar(albuns.map((a) => a.ano)),
  };
}

/** Agrega votos por padrinho (qtd + média geral). */
export function agregarPadrinhos(votos: VotoPadrinho[]): PadrinhoRanking[] {
  const map = new Map<string, { nome: string; soma: number; qtd: number }>();
  for (const v of votos) {
    if (!v.padrinho_id || !v.nome?.trim()) continue;
    const nota = Number(v.nota);
    if (!Number.isFinite(nota)) continue;
    const atual = map.get(v.padrinho_id);
    if (atual) {
      atual.soma += nota;
      atual.qtd += 1;
    } else {
      map.set(v.padrinho_id, {
        nome: v.nome.trim(),
        soma: nota,
        qtd: 1,
      });
    }
  }

  return [...map.entries()].map(([id, v]) => ({
    id,
    nome: v.nome,
    qtd: v.qtd,
    media: arredondarMedia(v.soma, v.qtd),
  }));
}

export function montarRankingPadrinhos(
  votos: VotoPadrinho[],
  minNotas = MIN_NOTAS_MEDIA_PADRINHO
): RankingPadrinhos {
  const todos = agregarPadrinhos(votos);
  const comAmostra = todos.filter((p) => p.qtd >= minNotas);

  return {
    mais_notas: [...todos].sort(
      (a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR")
    ),
    maiores_medias: comAmostra
      .filter((p) => p.media > MEDIA_ALTA_MIN)
      .sort(
        (a, b) =>
          b.media - a.media ||
          b.qtd - a.qtd ||
          a.nome.localeCompare(b.nome, "pt-BR")
      ),
    menores_medias: comAmostra
      .filter((p) => p.media < MEDIA_BAIXA_MAX)
      .sort(
        (a, b) =>
          a.media - b.media ||
          b.qtd - a.qtd ||
          a.nome.localeCompare(b.nome, "pt-BR")
      ),
  };
}
