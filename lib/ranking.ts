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
  mais_seguidores: PadrinhoRanking[];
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
    generos: contar(albuns.flatMap((a) => a.generos)),
    anos: contar(albuns.map((a) => a.ano)),
  };
}

function arredondarMedia(soma: number, qtd: number): number {
  return Math.round((soma / qtd) * 10) / 10;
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
  votos: VotoPadrinho[]
): RankingPadrinhos {
  const todos = agregarPadrinhos(votos);

  return {
    mais_notas: [...todos].sort(
      (a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR")
    ),
    mais_seguidores: [],
    maiores_medias: todos
      .filter((p) => p.media > MEDIA_ALTA_MIN)
      .sort(
        (a, b) =>
          b.media - a.media ||
          b.qtd - a.qtd ||
          a.nome.localeCompare(b.nome, "pt-BR")
      ),
    menores_medias: todos
      .filter((p) => p.media < MEDIA_BAIXA_MAX)
      .sort(
        (a, b) =>
          a.media - b.media ||
          b.qtd - a.qtd ||
          a.nome.localeCompare(b.nome, "pt-BR")
      ),
  };
}

export type SeguidorLinha = {
  seguido_id: string;
  nome: string;
  nickname?: string | null;
};

export function montarRankingSeguidores(
  follows: SeguidorLinha[]
): PadrinhoRanking[] {
  const map = new Map<
    string,
    { nome: string; nickname: string | null; qtd: number }
  >();
  for (const f of follows) {
    if (!f.seguido_id || !f.nome?.trim()) continue;
    const atual = map.get(f.seguido_id);
    if (atual) {
      atual.qtd += 1;
    } else {
      map.set(f.seguido_id, {
        nome: f.nome.trim(),
        nickname: f.nickname?.trim() || null,
        qtd: 1,
      });
    }
  }
  return [...map.entries()]
    .map(([id, v]) => ({
      id,
      nome: v.nome,
      nickname: v.nickname,
      qtd: v.qtd,
      media: 0,
    }))
    .sort(
      (a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, "pt-BR")
    );
}
