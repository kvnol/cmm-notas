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
  genero: string | null;
};

export type ContagemItem = {
  chave: string;
  qtd: number;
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

const QUASE_10 = 9.9;
const BAIXA_MAX = 4; // escala 0–10 (equivalente ~40/100 do 99Vidas)

function notaPodcast(a: AlbumRanking) {
  return Number(a.nota_podcast);
}

function notaPadrinhos(a: AlbumRanking) {
  return a.media_padrinhos == null ? null : Number(a.media_padrinhos);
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
    generos: contar(albuns.map((a) => a.genero)),
    anos: contar(albuns.map((a) => a.ano)),
  };
}
