import { getSupabase } from "./supabase";
import {
  calcularCompatibilidade,
  type Compatibilidade,
} from "./compatibilidade";
import {
  carregarPerfilPublico,
  type PadrinhoPerfilPublico,
} from "./padrinhos-perfil";
import type { AlbumCatalogoRef } from "./padrinhos-perfil-shared";

export const TIPOS_TOP = ["bandas", "albuns", "musicas"] as const;
export type TipoTop = (typeof TIPOS_TOP)[number];

export type NotaTopResumo = {
  media: number | null;
  qtd: number;
  minha: number | null;
};

export type NotasDosTops = {
  disponivel: boolean;
  bandas: NotaTopResumo;
  albuns: NotaTopResumo;
  musicas: NotaTopResumo;
};

const VAZIO: NotaTopResumo = { media: null, qtd: 0, minha: null };

export function ehTipoTop(valor: unknown): valor is TipoTop {
  return valor === "bandas" || valor === "albuns" || valor === "musicas";
}

export function tabelaTopNotasAusente(
  err: { message?: string; code?: string } | null
): boolean {
  if (!err) return false;
  const msg = err.message ?? "";
  return (
    err.code === "42P01" ||
    /top_notas/i.test(msg) ||
    /could not find the table/i.test(msg)
  );
}

function resumir(
  linhas: { autor_id: string; nota: number | string }[],
  visitanteId: string | null
): NotaTopResumo {
  if (!linhas.length) return { ...VAZIO };
  const notas = linhas.map((linha) => Number(linha.nota));
  const soma = notas.reduce((acc, nota) => acc + nota, 0);
  const minha =
    visitanteId == null
      ? null
      : linhas.find((linha) => linha.autor_id === visitanteId);
  return {
    media: Math.round((soma / notas.length) * 10) / 10,
    qtd: notas.length,
    minha: minha ? Number(minha.nota) : null,
  };
}

export async function carregarNotasDosTops(
  alvoId: string,
  visitanteId: string | null
): Promise<NotasDosTops> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("top_notas")
    .select("tipo, autor_id, nota")
    .eq("alvo_id", alvoId);

  if (error) {
    if (!tabelaTopNotasAusente(error)) console.error(error);
    return {
      disponivel: false,
      bandas: { ...VAZIO },
      albuns: { ...VAZIO },
      musicas: { ...VAZIO },
    };
  }

  const porTipo = (tipo: TipoTop) =>
    resumir(
      (data ?? []).filter((linha) => linha.tipo === tipo),
      visitanteId
    );

  return {
    disponivel: true,
    bandas: porTipo("bandas"),
    albuns: porTipo("albuns"),
    musicas: porTipo("musicas"),
  };
}

async function listarAlbunsCatalogo(): Promise<AlbumCatalogoRef[]> {
  const supabase = getSupabase();
  const out: AlbumCatalogoRef[] = [];
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await supabase
      .from("albuns")
      .select("slug, banda, album")
      .eq("ativo", true)
      .range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    for (const row of data) {
      if (row.slug && row.banda && row.album) {
        out.push({ slug: row.slug, banda: row.banda, album: row.album });
      }
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return out;
}

function paraComparacao(perfil: PadrinhoPerfilPublico) {
  return {
    top_bandas: perfil.top_bandas,
    top_albuns: perfil.top_albuns,
    top_albuns_slug: perfil.top_albuns_slug,
    top_musicas: perfil.top_musicas,
    albuns: perfil.albuns.map((album) => ({
      slug: album.slug,
      banda: album.banda,
      album: album.album,
      nota: album.nota,
    })),
  };
}

export async function carregarCompatibilidade(
  alvo: PadrinhoPerfilPublico,
  visitanteId: string | null
): Promise<Compatibilidade | null> {
  if (!visitanteId || visitanteId === alvo.id) return null;
  const visitante = await carregarPerfilPublico(visitanteId);
  if (!visitante) return null;
  const precisaCatalogo =
    alvo.top_albuns.length > 0 || visitante.top_albuns.length > 0;
  const catalogo = precisaCatalogo ? await listarAlbunsCatalogo() : [];
  return calcularCompatibilidade(
    paraComparacao(visitante),
    paraComparacao(alvo),
    catalogo
  );
}

export function listaDoTipo(
  perfil: PadrinhoPerfilPublico,
  tipo: TipoTop
): string[] {
  if (tipo === "bandas") return perfil.top_bandas;
  if (tipo === "albuns") return perfil.top_albuns;
  return perfil.top_musicas;
}
