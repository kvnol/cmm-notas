import {
  acharAlbumCatalogo,
  partirRotuloMusical,
  type AlbumCatalogoRef,
} from "./padrinhos-perfil-shared";

export type NivelCompatibilidade =
  | "muito baixa"
  | "baixa"
  | "média"
  | "alta"
  | "muito alta"
  | "super";

export type PerfilComparavel = {
  top_bandas: string[];
  top_albuns: string[];
  top_albuns_slug?: (string | null)[];
  top_musicas: string[];
  albuns: { slug: string; banda: string; album: string; nota: number }[];
  /** Chaves `confrontoId|itemId` dos votos em batalha. */
  votos_batalha?: string[];
};

export type PilarId = "notas" | "top" | "batalha";

export type Compatibilidade = {
  /** Versão do algoritmo (acompanha package quando a fórmula muda). */
  algoritmo_versao: string;
  percentual: number;
  nivel: NivelCompatibilidade;
  /**
   * False se nenhum pilar passou do piso, ou se a massa de evidência
   * C = Σ w_i·c_i (inativos = 0) fica abaixo do limiar — o anel mostra
   * “poucos dados”, sem tratar o % como medida confiável.
   * Pilar abaixo do piso fica fora do peso e de C.
   */
  evidencia_suficiente: boolean;
  /** Massa de evidência Σ w_i·c_i ∈ [0, 1]. */
  confianca_global: number;
  /** Pilares que entraram no peso (passaram no piso). */
  pilares_ativos: PilarId[];
  /**
   * True se o Top 5 teve S > 0 (item, banda ou estilo específico).
   * Estilo conta no cálculo e no rótulo “poucos”; não entra nas contagens
   * bandas/álbuns/músicas. Tags genéricas (Rock/Metal) não ligam este flag.
   */
  tem_afinidade_top: boolean;
  bandas_em_comum: number;
  albuns_em_comum: number;
  musicas_em_comum: number;
  notas_em_comum: number;
  votos_batalha_em_comum: number;
};

/**
 * Configuração calibrável do algoritmo — único lugar para pesos, k, pisos,
 * camadas do Top e cortes de nível. Calibração futura = editar estes valores.
 */
export const COMPATIBILIDADE_VERSAO = "1.25.16";

export const PESOS_COMPATIBILIDADE = {
  notas: 0.5,
  top: 0.3,
  batalha: 0.2,
} as const;

export const K_CONFIANCA_NOTAS = 5;
export const K_CONFIANCA_BATALHA = 2;
export const K_CONFIANCA_TOP = 2;

export const MIN_INTERSECAO_NOTAS = 2;
export const MIN_INTERSECAO_BATALHA = 2;
export const MIN_ITENS_TOP = 2;

/**
 * Massa mínima C = Σ w_i·c_i. Tetos de pilar único (intencional):
 * batalhas ≤ 0,20; Top ≤ 0,3·5/7 ≈ 0,214; notas só com n ≥ 8.
 * A confiança só altera a proporção entre pilares e o valor de C;
 * nunca o S (concordância) de cada pilar.
 */
export const MIN_CONFIANCA_GLOBAL = 0.3;
/** Mesmo epsilon do arredondamento: C na fronteira 0,3 não falha por float. */
export const EPS_CONFIANCA = 1e-9;

/** Único ponto de comparação do limiar C — anel, extremos e logs usam o booleano. */
export function atingeLimiarConfianca(C: number): boolean {
  return C + EPS_CONFIANCA >= MIN_CONFIANCA_GLOBAL;
}

export const TETO_TOP5 = 5;

/** Pontos base das camadas exclusivas do Top 5. */
export const TOP_MATCH = {
  exato: 1,
  mesmaBanda: 0.5,
  estilo: 0.25,
} as const;

/**
 * Posição: max(PISO, 1 - QUEDA · d / max(1, n-1)).
 * Com posições válidas o mínimo é exatamente PISO (distância n−1);
 * o max é só piso de segurança e nunca atua nesse domínio.
 */
export const TOP_POSICAO = {
  piso: 0.45,
  queda: 0.55,
} as const;

/** Cortes inferiores de cada nível (inclusive). */
export const NIVEIS_COMPAT = {
  super: 90,
  muitoAlta: 75,
  alta: 60,
  media: 40,
  baixa: 20,
} as const;

/**
 * Gêneros Discogs/cadastro amplos demais — empatariam quase todo o catálogo
 * de rock/metal. Só estilos/subgêneros entram na afinidade 0,25.
 */
const GENEROS_GENERICO_COMPAT = new Set([
  "rock",
  "metal",
  "pop",
  "electronic",
  "jazz",
  "blues",
  "classical",
  "folk",
  "folk world country",
  "world",
  "country",
  "hip hop",
  "hiphop",
  "latin",
  "reggae",
  "funk soul",
  "funk",
  "soul",
  "stage screen",
  "soundtrack",
  "non music",
  "childrens",
  "brass military",
]);

/** True se o tag é específico o bastante para contar na camada de gênero. */
export function generoUtilParaCompatibilidade(valor: string): boolean {
  const g = normalizarNomeMusical(valor);
  if (!g) return false;
  return !GENEROS_GENERICO_COMPAT.has(g);
}

/** Chave estável de um voto (mesmo confronto + mesmo item escolhido). */
export function chaveVotoBatalha(confrontoId: string, itemId: string): string {
  return `${confrontoId}|${itemId}`;
}

export function normalizarNomeMusical(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function semEdicao(valor: string): string {
  return normalizarNomeMusical(valor.replace(/\([^)]*\)|\[[^\]]*\]/g, " "));
}

export function nivelCompatibilidade(percentual: number): NivelCompatibilidade {
  if (percentual >= NIVEIS_COMPAT.super) return "super";
  if (percentual >= NIVEIS_COMPAT.muitoAlta) return "muito alta";
  if (percentual >= NIVEIS_COMPAT.alta) return "alta";
  if (percentual >= NIVEIS_COMPAT.media) return "média";
  if (percentual >= NIVEIS_COMPAT.baixa) return "baixa";
  return "muito baixa";
}

export function rotuloNivel(nivel: NivelCompatibilidade): string {
  if (nivel === "super") return "Super";
  return nivel.charAt(0).toUpperCase() + nivel.slice(1);
}

/**
 * Contagens do anel (bandas/álbuns/músicas/notas/batalhas).
 * Estilo/subgênero do Top não entra aqui — vai em `tem_afinidade_top`.
 */
export function temOverlapCompatibilidade(c: Compatibilidade): boolean {
  return (
    c.bandas_em_comum > 0 ||
    c.albuns_em_comum > 0 ||
    c.musicas_em_comum > 0 ||
    c.notas_em_comum > 0 ||
    c.votos_batalha_em_comum > 0
  );
}

/**
 * Três estados de UI:
 * - suficiente → nível (e %);
 * - poucos → overlap nas contagens **ou** afinidade de Top (inclui estilo
 *   específico 0,25), mas abaixo do limiar/piso;
 * - nenhum → sem contagens e sem S_top > 0 (Top vazio de match, ou só
 *   tags genéricas Rock/Metal ignoradas).
 */
export function estadoExibicaoCompatibilidade(
  c: Compatibilidade
): "suficiente" | "poucos" | "nenhum" {
  if (c.evidencia_suficiente) return "suficiente";
  if (temOverlapCompatibilidade(c) || c.tem_afinidade_top) return "poucos";
  return "nenhum";
}

export function rotuloEstadoCompatibilidade(
  c: Compatibilidade
): string {
  const estado = estadoExibicaoCompatibilidade(c);
  if (estado === "suficiente") return rotuloNivel(c.nivel);
  if (estado === "poucos") return "Poucos dados";
  return "Sem dados em comum";
}

/** Top 5 mais/menos e notificações só usam pares com evidência suficiente. */
export function elegivelParaExtremos(c: Compatibilidade): boolean {
  return c.evidencia_suficiente;
}

const COR_ANEL: { em: number; rgb: [number, number, number] }[] = [
  { em: 0, rgb: [163, 163, 163] },
  { em: 33, rgb: [250, 204, 21] },
  { em: 66, rgb: [249, 115, 22] },
  { em: 100, rgb: [200, 16, 46] },
];

/** Cor do anel: cinza em 0%, amarelo, laranja e o vermelho do site em 100%. */
export function corCompatibilidade(percentual: number): string {
  const p = Math.min(100, Math.max(0, percentual));
  let i = 0;
  while (i < COR_ANEL.length - 2 && p > COR_ANEL[i + 1]!.em) i += 1;
  const inicio = COR_ANEL[i]!;
  const fim = COR_ANEL[i + 1]!;
  const t = (p - inicio.em) / (fim.em - inicio.em);
  const canal = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${canal(inicio.rgb[0], fim.rgb[0])}, ${canal(inicio.rgb[1], fim.rgb[1])}, ${canal(inicio.rgb[2], fim.rgb[2])})`;
}

const PARADAS_TEXTO = [0, 33, 66, 100] as const;

/** Cor do percentual em texto: mesma escala do anel, com tons legíveis no tema ativo. */
export function corTextoCompatibilidade(percentual: number): string {
  const p = Math.min(100, Math.max(0, percentual));
  let i = 0;
  while (i < PARADAS_TEXTO.length - 2 && p > PARADAS_TEXTO[i + 1]!) i += 1;
  const inicio = PARADAS_TEXTO[i]!;
  const fim = PARADAS_TEXTO[i + 1]!;
  const t = (p - inicio) / (fim - inicio);
  const pctFim = Math.round(t * 100);
  return `color-mix(in srgb, rgb(var(--cmm-compat-${fim})) ${pctFim}%, rgb(var(--cmm-compat-${inicio})))`;
}

function intersecao(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const item of a) if (b.has(item)) n += 1;
  return n;
}

function bandasDe(perfil: PerfilComparavel): Set<string> {
  const set = new Set<string>();
  const add = (valor: string) => {
    const n = normalizarNomeMusical(valor);
    if (n) set.add(n);
  };
  for (const banda of perfil.top_bandas) add(banda);
  for (const item of [...perfil.top_albuns, ...perfil.top_musicas]) {
    add(partirRotuloMusical(item).artista);
  }
  for (const album of perfil.albuns) add(album.banda);
  return set;
}

function musicasDe(perfil: PerfilComparavel): Set<string> {
  const set = new Set<string>();
  for (const item of perfil.top_musicas) {
    const { artista, titulo } = partirRotuloMusical(item);
    const chave = `${normalizarNomeMusical(artista)}|${semEdicao(titulo ?? item)}`;
    if (chave !== "|") set.add(chave);
  }
  return set;
}

function aliasesAlbum(input: {
  slug?: string | null;
  banda: string;
  album: string;
}): string[] {
  const keys: string[] = [];
  if (input.slug) keys.push(`slug:${input.slug}`);
  const nome = `${normalizarNomeMusical(input.banda)}|${semEdicao(input.album)}`;
  if (nome !== "|") keys.push(`nome:${nome}`);
  return keys;
}

function albunsDe(
  perfil: PerfilComparavel,
  catalogo: AlbumCatalogoRef[]
): string[][] {
  const itens: string[][] = [];
  const adicionar = (aliases: string[]) => {
    const limpos = aliases.filter(Boolean);
    if (!limpos.length) return;
    const existente = itens.find((item) =>
      item.some((chave) => limpos.includes(chave))
    );
    if (existente) {
      for (const chave of limpos) {
        if (!existente.includes(chave)) existente.push(chave);
      }
      return;
    }
    itens.push([...limpos]);
  };

  for (const album of perfil.albuns) {
    adicionar(
      aliasesAlbum({
        slug: album.slug,
        banda: album.banda,
        album: album.album,
      })
    );
  }

  perfil.top_albuns.forEach((rotulo, i) => {
    const slugSalvo = perfil.top_albuns_slug?.[i] ?? null;
    const match = slugSalvo
      ? catalogo.find((item) => item.slug === slugSalvo) ?? {
          slug: slugSalvo,
          banda: partirRotuloMusical(rotulo).artista,
          album: partirRotuloMusical(rotulo).titulo ?? rotulo,
        }
      : acharAlbumCatalogo(rotulo, catalogo);
    const partes = partirRotuloMusical(rotulo);
    adicionar(
      aliasesAlbum({
        slug: match?.slug ?? slugSalvo,
        banda: match?.banda ?? partes.artista,
        album: match?.album ?? partes.titulo ?? rotulo,
      })
    );
  });

  return itens;
}

function sobreposicaoAlbuns(
  a: string[][],
  b: string[][]
): { comuns: number } {
  const usados = new Set<number>();
  let comuns = 0;
  for (const aliases of a) {
    const idx = b.findIndex(
      (outro, i) =>
        !usados.has(i) && aliases.some((chave) => outro.includes(chave))
    );
    if (idx >= 0) {
      usados.add(idx);
      comuns += 1;
    }
  }
  return { comuns };
}

function notasDe(perfil: PerfilComparavel): Map<string, number> {
  const map = new Map<string, number>();
  for (const album of perfil.albuns) {
    map.set(album.slug, album.nota);
  }
  return map;
}

/** Proximidade das notas no mesmo álbum: diferença 0 vale 1, diferença 10 vale 0. */
export function proximidadeNotas(a: number, b: number): number {
  return 1 - Math.min(10, Math.abs(a - b)) / 10;
}

export type ScorePilar = {
  /** Tamanho da amostra (álbuns/confrontos em comum). */
  comuns: number;
  /** Concordância pura (sem shrinkage). */
  score: number;
  /** n / (n + k) — reduz o peso do pilar, não a concordância. */
  confianca: number;
};

/**
 * S_notas: P = média das proximidades só na interseção I
 * (álbuns avaliados pelos dois). Confiança = |I|/(|I|+k) vai para o peso.
 * Sem interseção → null. Abaixo de MIN_INTERSECAO_NOTAS o pilar não entra.
 */
export function scoreNotasIntersecao(
  a: Map<string, number>,
  b: Map<string, number>,
  k = K_CONFIANCA_NOTAS
): ScorePilar | null {
  if (!a.size || !b.size) return null;
  let comuns = 0;
  let soma = 0;
  for (const [slug, nota] of a) {
    const outra = b.get(slug);
    if (outra == null) continue;
    comuns += 1;
    soma += proximidadeNotas(nota, outra);
  }
  if (!comuns) return null;
  const proximidade = soma / comuns;
  return {
    comuns,
    score: proximidade,
    confianca: comuns / (comuns + k),
  };
}

/**
 * Multiplicador de posição no Top.
 * `tamanho` = **n (por lista)** = max(|A|, |B|) daquela lista (até 5) —
 * distinto de **n̄ (média)** usada só na confiança do pilar Top.
 * Mesma posição → 1; distância d → 1 - 0,55·d / max(1, n-1),
 * com piso 0,45 (atingido na distância máxima quando n = 5).
 * Vale em todas as camadas (exato, banda e estilo) — intencional:
 * match de estilo em posições distantes vale no máx. ~0,11.
 */
export function pesoPosicaoTop(
  indiceA: number,
  indiceB: number,
  tamanho: number
): number {
  if (indiceA === indiceB) return 1;
  const alcance = Math.max(1, tamanho - 1);
  return Math.max(
    TOP_POSICAO.piso,
    1 - (TOP_POSICAO.queda * Math.abs(indiceA - indiceB)) / alcance
  );
}

type ItemTopCamada = {
  indice: number;
  /** Chaves de match exato (álbum/faixa/banda). */
  exato: string[];
  /** Chave de afinidade parcial (banda/artista). */
  parcial: string | null;
  /** Gêneros do cadastro do álbum (normalizados), quando houver. */
  generos: string[];
};

function temGeneroEmComum(a: string[], b: string[]): boolean {
  if (!a.length || !b.length) return false;
  const setB = new Set(b);
  return a.some((g) => setB.has(g));
}

/**
 * Camadas do Top 5 (exclusivas: vale só o melhor match por item de A):
 * - item exato → TOP_MATCH.exato
 * - mesmo artista/banda → TOP_MATCH.mesmaBanda
 * - ≥1 estilo/subgênero → TOP_MATCH.estilo (heurística; posição ainda multiplica)
 *
 * Ordem: itens de A por posição (índice 0…n). Para cada A, varre B livres e
 * fica com o maior pts; empate → menor |pos_A − pos_B|. B escolhido não reusa.
 * Piso: **ambas** as listas precisam de ≥ MIN_ITENS_TOP itens
 * (|A| ≥ 2 e |B| ≥ 2); senão a lista fica fora do pilar.
 * Normaliza por n = max(|A|, |B|) limitado a 5.
 */
function scoreTopCamadas(
  a: ItemTopCamada[],
  b: ItemTopCamada[]
): { score: number; n: number } | null {
  if (a.length < MIN_ITENS_TOP || b.length < MIN_ITENS_TOP) return null;
  const denom = Math.min(TETO_TOP5, Math.max(a.length, b.length));

  const usados = new Set<number>();
  let soma = 0;
  const tamanho = Math.max(
    a.reduce((m, x) => Math.max(m, x.indice + 1), 0),
    b.reduce((m, x) => Math.max(m, x.indice + 1), 0),
    1
  );

  const ordenadosA = [...a].sort((x, y) => x.indice - y.indice);
  for (const itemA of ordenadosA) {
    let melhor: { indice: number; pts: number; dist: number } | null = null;
    for (const itemB of b) {
      if (usados.has(itemB.indice)) continue;
      const mesmoExato = itemA.exato.some((chave) =>
        itemB.exato.includes(chave)
      );
      let base = 0;
      if (mesmoExato) base = TOP_MATCH.exato;
      else if (
        itemA.parcial &&
        itemB.parcial &&
        itemA.parcial === itemB.parcial
      ) {
        base = TOP_MATCH.mesmaBanda;
      } else if (temGeneroEmComum(itemA.generos, itemB.generos)) {
        base = TOP_MATCH.estilo;
      } else continue;
      const dist = Math.abs(itemA.indice - itemB.indice);
      const pts = base * pesoPosicaoTop(itemA.indice, itemB.indice, tamanho);
      if (
        !melhor ||
        pts > melhor.pts ||
        (pts === melhor.pts && dist < melhor.dist)
      ) {
        melhor = { indice: itemB.indice, pts, dist };
      }
    }
    if (!melhor) continue;
    usados.add(melhor.indice);
    soma += melhor.pts;
  }

  return { score: Math.min(1, soma / denom), n: denom };
}

function generosDoCatalogo(
  match: AlbumCatalogoRef | null | undefined
): string[] {
  if (!match?.generos?.length) return [];
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const bruto of match.generos) {
    if (typeof bruto !== "string") continue;
    if (!generoUtilParaCompatibilidade(bruto)) continue;
    const g = normalizarNomeMusical(bruto);
    if (!g || vistos.has(g)) continue;
    vistos.add(g);
    out.push(g);
  }
  return out;
}

function topBandasCamadas(perfil: PerfilComparavel): ItemTopCamada[] {
  const out: ItemTopCamada[] = [];
  perfil.top_bandas.forEach((banda, indice) => {
    const chave = normalizarNomeMusical(banda);
    if (!chave) return;
    out.push({ indice, exato: [chave], parcial: chave, generos: [] });
  });
  return out;
}

function topMusicasCamadas(perfil: PerfilComparavel): ItemTopCamada[] {
  const out: ItemTopCamada[] = [];
  perfil.top_musicas.forEach((item, indice) => {
    const { artista, titulo } = partirRotuloMusical(item);
    const artistaN = normalizarNomeMusical(artista);
    const faixa = `${artistaN}|${semEdicao(titulo ?? item)}`;
    if (faixa === "|") return;
    out.push({
      indice,
      exato: [faixa],
      parcial: artistaN || null,
      generos: [],
    });
  });
  return out;
}

function topAlbunsCamadas(
  perfil: PerfilComparavel,
  catalogo: AlbumCatalogoRef[]
): ItemTopCamada[] {
  const out: ItemTopCamada[] = [];
  perfil.top_albuns.forEach((rotulo, indice) => {
    const slugSalvo = perfil.top_albuns_slug?.[indice] ?? null;
    const match = slugSalvo
      ? catalogo.find((item) => item.slug === slugSalvo) ?? null
      : acharAlbumCatalogo(rotulo, catalogo);
    const partes = partirRotuloMusical(rotulo);
    const banda = match?.banda ?? partes.artista;
    const album = match?.album ?? partes.titulo ?? rotulo;
    const exato = aliasesAlbum({
      slug: match?.slug ?? slugSalvo,
      banda,
      album,
    });
    if (!exato.length) return;
    out.push({
      indice,
      exato,
      parcial: normalizarNomeMusical(banda) || null,
      generos: generosDoCatalogo(match),
    });
  });
  return out;
}

/**
 * S_top5: média das listas em que **ambos** têm ≥ MIN_ITENS_TOP itens
 * (bandas, álbuns e/ou músicas). Lista abaixo do piso ou só de um lado
 * é ignorada (fora do peso e de C).
 *
 * **n (por lista)** = max(|A|, |B|) ≤ 5 — usado na posição e na normalização.
 * **n̄ (média)** = média desses n entre as listas que passaram no piso —
 * usado só na confiança: c = n̄ / (n̄ + k).
 *
 * Confiança do Top cresce com o tamanho das listas, não com os matches
 * (diferente de Notas/Batalhas, que usam interseção): duas listas cheias
 * sem overlap são evidência real de gostos diferentes, não “falta de dados”.
 */
function scoreTopListas(
  a: PerfilComparavel,
  b: PerfilComparavel,
  catalogo: AlbumCatalogoRef[]
): ScorePilar | null {
  const partes: { score: number; n: number }[] = [];
  const bandas = scoreTopCamadas(topBandasCamadas(a), topBandasCamadas(b));
  if (bandas != null) partes.push(bandas);
  const albuns = scoreTopCamadas(
    topAlbunsCamadas(a, catalogo),
    topAlbunsCamadas(b, catalogo)
  );
  if (albuns != null) partes.push(albuns);
  const musicas = scoreTopCamadas(topMusicasCamadas(a), topMusicasCamadas(b));
  if (musicas != null) partes.push(musicas);
  if (!partes.length) return null;
  const score =
    partes.reduce((acc, v) => acc + v.score, 0) / partes.length;
  const nBarra = partes.reduce((acc, v) => acc + v.n, 0) / partes.length;
  return {
    comuns: Math.round(nBarra),
    score,
    confianca: nBarra / (nBarra + K_CONFIANCA_TOP),
  };
}

/**
 * Percentual final: half-up sobre 100·bruto, sem arredondar S_i, c_i nem
 * pesos no meio. Epsilon evita 28,499999… → 28 por erro de float.
 */
export function arredondarPercentual(bruto: number): number {
  const x = Math.min(1, Math.max(0, bruto)) * 100;
  return Math.floor(x + 0.5 + 1e-9);
}

/** Mapa confrontoId → itemId escolhido. */
function mapaVotosBatalha(
  votos: Iterable<string>
): Map<string, string> {
  const map = new Map<string, string>();
  for (const chave of votos) {
    const sep = chave.indexOf("|");
    if (sep <= 0 || sep >= chave.length - 1) continue;
    const confronto = chave.slice(0, sep);
    const item = chave.slice(sep + 1);
    if (confronto && item) map.set(confronto, item);
  }
  return map;
}

/**
 * S_batalhas: taxa = (mesmo lado) / (confrontos em que ambos votaram).
 * Confiança = |B|/(|B|+k) vai para o peso (k menor — batalhas são mais raras).
 * Sem confronto em comum → null.
 */
export function scoreBatalhasConcordancia(
  votosA: Iterable<string>,
  votosB: Iterable<string>,
  k = K_CONFIANCA_BATALHA
): ScorePilar | null {
  const a = mapaVotosBatalha(votosA);
  const b = mapaVotosBatalha(votosB);
  if (!a.size || !b.size) return null;
  let confrontos = 0;
  let iguais = 0;
  for (const [confronto, itemA] of a) {
    const itemB = b.get(confronto);
    if (itemB == null) continue;
    confrontos += 1;
    if (itemA === itemB) iguais += 1;
  }
  if (!confrontos) return null;
  return {
    comuns: confrontos,
    score: iguais / confrontos,
    confianca: confrontos / (confrontos + k),
  };
}

/**
 * Peso efetivo = base × confiança; normaliza entre os pilares ativos.
 */
export function pesosDinamicos(
  ativos: { id: PilarId; confianca: number }[]
): Record<PilarId, number> {
  const base = PESOS_COMPATIBILIDADE;
  const out: Record<PilarId, number> = {
    notas: 0,
    top: 0,
    batalha: 0,
  };
  let soma = 0;
  const brutos: { id: PilarId; w: number }[] = [];
  for (const { id, confianca } of ativos) {
    const w = base[id] * Math.min(1, Math.max(0, confianca));
    brutos.push({ id, w });
    soma += w;
  }
  if (soma <= 0) return out;
  for (const { id, w } of brutos) {
    out[id] = w / soma;
  }
  return out;
}

/**
 * Massa de evidência: Σ w_i·c_i com pilares inativos (ou abaixo do piso) = 0.
 * Diferente da normalização relativa dos pesos — um pilar sozinho fraco
 * não “vira” confiança 100%.
 */
export function confiancaGlobal(
  ativos: { id: PilarId; confianca: number }[]
): number {
  let soma = 0;
  for (const { id, confianca } of ativos) {
    soma +=
      PESOS_COMPATIBILIDADE[id] * Math.min(1, Math.max(0, confianca));
  }
  return soma;
}

export function calcularCompatibilidade(
  a: PerfilComparavel,
  b: PerfilComparavel,
  catalogo: AlbumCatalogoRef[] = []
): Compatibilidade | null {
  const bandasA = bandasDe(a);
  const bandasB = bandasDe(b);
  const musicasA = musicasDe(a);
  const musicasB = musicasDe(b);
  const albunsA = albunsDe(a, catalogo);
  const albunsB = albunsDe(b, catalogo);
  const notasA = notasDe(a);
  const notasB = notasDe(b);
  const votosA = a.votos_batalha ?? [];
  const votosB = b.votos_batalha ?? [];
  const albuns = sobreposicaoAlbuns(albunsA, albunsB);
  const notas = scoreNotasIntersecao(notasA, notasB);
  const top = scoreTopListas(a, b, catalogo);
  const batalha = scoreBatalhasConcordancia(votosA, votosB);
  /** Abaixo do piso: fora do peso e de C; ainda pode aparecer na contagem. */
  const notasNoScore =
    notas != null && notas.comuns >= MIN_INTERSECAO_NOTAS ? notas : null;
  const topNoScore = top;
  const batalhaNoScore =
    batalha != null && batalha.comuns >= MIN_INTERSECAO_BATALHA
      ? batalha
      : null;

  const ativos: { id: PilarId; confianca: number }[] = [];
  if (notasNoScore != null) {
    ativos.push({ id: "notas", confianca: notasNoScore.confianca });
  }
  if (topNoScore != null) {
    ativos.push({ id: "top", confianca: topNoScore.confianca });
  }
  if (batalhaNoScore != null) {
    ativos.push({ id: "batalha", confianca: batalhaNoScore.confianca });
  }

  const bandasComuns = intersecao(bandasA, bandasB);
  const musicasComuns = intersecao(musicasA, musicasB);
  const temDados =
    bandasA.size > 0 ||
    bandasB.size > 0 ||
    albunsA.length > 0 ||
    albunsB.length > 0 ||
    musicasA.size > 0 ||
    musicasB.size > 0 ||
    notasA.size > 0 ||
    notasB.size > 0 ||
    votosA.length > 0 ||
    votosB.length > 0;

  const C = confiancaGlobal(ativos);
  const evidencia = ativos.length > 0 && atingeLimiarConfianca(C);

  const temAfinidadeTop = topNoScore != null && topNoScore.score > 0;

  if (!ativos.length) {
    if (!temDados) return null;
    return {
      algoritmo_versao: COMPATIBILIDADE_VERSAO,
      percentual: 0,
      nivel: nivelCompatibilidade(0),
      evidencia_suficiente: false,
      confianca_global: 0,
      pilares_ativos: [],
      tem_afinidade_top: false,
      bandas_em_comum: bandasComuns,
      albuns_em_comum: albuns.comuns,
      musicas_em_comum: musicasComuns,
      notas_em_comum: notas?.comuns ?? 0,
      votos_batalha_em_comum: batalha?.comuns ?? 0,
    };
  }

  const pesos = pesosDinamicos(ativos);
  let bruto = 0;
  if (notasNoScore != null) bruto += pesos.notas * notasNoScore.score;
  if (topNoScore != null) bruto += pesos.top * topNoScore.score;
  if (batalhaNoScore != null) bruto += pesos.batalha * batalhaNoScore.score;

  const percentual = arredondarPercentual(bruto);

  return {
    algoritmo_versao: COMPATIBILIDADE_VERSAO,
    percentual,
    nivel: nivelCompatibilidade(percentual),
    evidencia_suficiente: evidencia,
    confianca_global: C,
    pilares_ativos: ativos.map((p) => p.id),
    tem_afinidade_top: temAfinidadeTop,
    bandas_em_comum: bandasComuns,
    albuns_em_comum: albuns.comuns,
    musicas_em_comum: musicasComuns,
    notas_em_comum: notas?.comuns ?? 0,
    votos_batalha_em_comum: batalha?.comuns ?? 0,
  };
}

/**
 * Log anonimizado para calibração (Vercel/logs).
 * Só: versão, pct, nível, C, evidência, pilares e contagens agregadas.
 * Sem IDs de usuário, nicknames ou slugs de álbuns.
 *
 * Amostra 1 em N (padrão 10) para não virar ruído em force-dynamic.
 * COMPAT_LOG=0 desliga; COMPAT_LOG_SAMPLE=1 registra tudo.
 */
export function registrarCompatibilidadeCalibracao(
  c: Compatibilidade
): void {
  if (process.env.COMPAT_LOG === "0") return;
  const amostra = Number(process.env.COMPAT_LOG_SAMPLE ?? "10");
  const n = Number.isFinite(amostra) && amostra >= 1 ? amostra : 10;
  if (n > 1 && Math.random() * n >= 1) return;
  console.info(
    "[compat]",
    JSON.stringify({
      v: c.algoritmo_versao,
      pct: c.percentual,
      nivel: c.nivel,
      C: Math.round(c.confianca_global * 1000) / 1000,
      evidencia: c.evidencia_suficiente,
      pilares: c.pilares_ativos,
      notas_n: c.notas_em_comum,
      batalha_n: c.votos_batalha_em_comum,
    })
  );
}

export const TOP_COMPATIVEIS = 5;

export type ScoreCompatibilidade = {
  id: string;
  percentual: number;
};

/** Top mais e menos compatíveis, sem repetir a mesma pessoa nos dois lados. */
export function extremosCompatibilidade<T extends ScoreCompatibilidade>(
  itens: T[],
  limite = TOP_COMPATIVEIS
): { mais: T[]; menos: T[] } {
  const ordenados = [...itens].sort(
    (a, b) => b.percentual - a.percentual || a.id.localeCompare(b.id)
  );
  const mais = ordenados.slice(0, limite);
  const idsMais = new Set(mais.map((item) => item.id));
  const menos = [...ordenados]
    .filter((item) => !idsMais.has(item.id))
    .sort((a, b) => a.percentual - b.percentual || a.id.localeCompare(b.id))
    .slice(0, limite);
  return { mais, menos };
}
