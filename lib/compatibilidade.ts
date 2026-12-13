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
};

export type Compatibilidade = {
  percentual: number;
  nivel: NivelCompatibilidade;
  bandas_em_comum: number;
  albuns_em_comum: number;
  musicas_em_comum: number;
  notas_em_comum: number;
};

const PESOS = {
  bandas: 0.25,
  albuns: 0.25,
  musicas: 0.15,
  notas: 0.35,
} as const;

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
  if (percentual >= 90) return "super";
  if (percentual >= 75) return "muito alta";
  if (percentual >= 60) return "alta";
  if (percentual >= 40) return "média";
  if (percentual >= 20) return "baixa";
  return "muito baixa";
}

export function rotuloNivel(nivel: NivelCompatibilidade): string {
  if (nivel === "super") return "Super";
  return nivel.charAt(0).toUpperCase() + nivel.slice(1);
}

const COR_ANEL: { em: number; rgb: [number, number, number] }[] = [
  { em: 0, rgb: [255, 255, 255] },
  { em: 33, rgb: [250, 204, 21] },
  { em: 66, rgb: [249, 115, 22] },
  { em: 100, rgb: [200, 16, 46] },
];

/** Cor do anel: branco em 0%, amarelo, laranja e o vermelho do site em 100%. */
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

/**
 * Similaridade pelos itens em comum.
 * O quanto o menor conjunto está contido no outro pesa mais,
 * e tamanhos muito diferentes reduzem um pouco o resultado.
 */
function similaridadeConjuntos(inter: number, a: number, b: number): number {
  if (!a || !b || !inter) return 0;
  const menor = Math.min(a, b);
  const maior = Math.max(a, b);
  return (inter / menor) * (0.7 + 0.3 * (menor / maior));
}

function similaridadeSets(a: Set<string>, b: Set<string>): number {
  return similaridadeConjuntos(intersecao(a, b), a.size, b.size);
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
): { comuns: number; similaridade: number } {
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
  return {
    comuns,
    similaridade: similaridadeConjuntos(comuns, a.length, b.length),
  };
}

function notasDe(
  perfil: PerfilComparavel
): Map<string, number> {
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

function scoreNotas(
  a: Map<string, number>,
  b: Map<string, number>
): { comuns: number; score: number } {
  let comuns = 0;
  let soma = 0;
  for (const [slug, nota] of a) {
    const outra = b.get(slug);
    if (outra == null) continue;
    comuns += 1;
    soma += proximidadeNotas(nota, outra);
  }
  if (!comuns) return { comuns: 0, score: 0 };
  const proximidade = soma / comuns;
  const cobertura = similaridadeConjuntos(comuns, a.size, b.size);
  return { comuns, score: proximidade * cobertura };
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
  const albuns = sobreposicaoAlbuns(albunsA, albunsB);
  const notas = scoreNotas(notasA, notasB);

  const partes: { peso: number; valor: number }[] = [];
  if (bandasA.size || bandasB.size) {
    partes.push({ peso: PESOS.bandas, valor: similaridadeSets(bandasA, bandasB) });
  }
  if (albunsA.length || albunsB.length) {
    partes.push({ peso: PESOS.albuns, valor: albuns.similaridade });
  }
  if (musicasA.size || musicasB.size) {
    partes.push({
      peso: PESOS.musicas,
      valor: similaridadeSets(musicasA, musicasB),
    });
  }
  if (notasA.size || notasB.size) {
    partes.push({ peso: PESOS.notas, valor: notas.score });
  }
  if (!partes.length) return null;

  const totalPeso = partes.reduce((acc, parte) => acc + parte.peso, 0);
  const bruto =
    partes.reduce((acc, parte) => acc + parte.peso * parte.valor, 0) / totalPeso;
  const percentual = Math.round(Math.min(1, Math.max(0, bruto)) * 100);

  return {
    percentual,
    nivel: nivelCompatibilidade(percentual),
    bandas_em_comum: intersecao(bandasA, bandasB),
    albuns_em_comum: albuns.comuns,
    musicas_em_comum: intersecao(musicasA, musicasB),
    notas_em_comum: notas.comuns,
  };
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
