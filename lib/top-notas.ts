import { getSupabase } from "./supabase";
import {
  mediaRecebidaTops,
  montarRankingMediasTops,
  type MediaPerfil,
  type RankingMediasTops,
} from "./media-perfil";
import {
  calcularCompatibilidade,
  type Compatibilidade,
} from "./compatibilidade";
import {
  carregarPerfilPublico,
  type PadrinhoPerfilPublico,
} from "./padrinhos-perfil";
import {
  normalizarPapel,
  type AlbumCatalogoRef,
  type PapelPadrinho,
} from "./padrinhos-perfil-shared";

export const TIPOS_TOP = ["bandas", "albuns", "musicas"] as const;
export type TipoTop = (typeof TIPOS_TOP)[number];

export type NotaTopAutor = {
  id: string;
  nome: string;
  foto_url: string | null;
  papel?: PapelPadrinho | null;
  nota: number;
};

export type NotaTopResumo = {
  media: number | null;
  qtd: number;
  minha: number | null;
};

export type NotasDoTopDetalhe = {
  media: number | null;
  qtd: number;
  autores: NotaTopAutor[];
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

export async function listarNotasDoTop(
  alvoId: string,
  tipo: TipoTop
): Promise<NotasDoTopDetalhe | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("top_notas")
    .select("autor_id, nota")
    .eq("alvo_id", alvoId)
    .eq("tipo", tipo);

  if (error) {
    if (!tabelaTopNotasAusente(error)) console.error(error);
    return null;
  }

  const linhas = data ?? [];
  if (!linhas.length) return { media: null, qtd: 0, autores: [] };

  const ids = [...new Set(linhas.map((linha) => linha.autor_id))];
  let autoresRows: Array<{
    id: string;
    nome: string;
    foto_url: string | null;
    papel?: string | null;
  }> = [];

  const comPapel = await supabase
    .from("padrinhos")
    .select("id, nome, foto_url, papel")
    .in("id", ids);

  if (comPapel.error && /papel/i.test(comPapel.error.message ?? "")) {
    const semPapel = await supabase
      .from("padrinhos")
      .select("id, nome, foto_url")
      .in("id", ids);
    if (semPapel.error) {
      console.error(semPapel.error);
      return null;
    }
    autoresRows = semPapel.data ?? [];
  } else if (comPapel.error) {
    console.error(comPapel.error);
    return null;
  } else {
    autoresRows = comPapel.data ?? [];
  }

  const porId = new Map(
    autoresRows.map((p) => [
      p.id,
      {
        nome: String(p.nome ?? "Padrinho"),
        foto_url: p.foto_url ?? null,
        papel: normalizarPapel(p.papel),
      },
    ])
  );

  const autores = linhas
    .map((linha) => {
      const autor = porId.get(linha.autor_id);
      if (!autor) return null;
      const item: NotaTopAutor = {
        id: linha.autor_id as string,
        nome: autor.nome,
        foto_url: autor.foto_url,
        papel: autor.papel,
        nota: Number(linha.nota),
      };
      return item;
    })
    .filter((item): item is NotaTopAutor => item != null)
    .sort(
      (a, b) => b.nota - a.nota || a.nome.localeCompare(b.nome, "pt-BR")
    );

  const notas = linhas.map((linha) => Number(linha.nota));
  const soma = notas.reduce((acc, nota) => acc + nota, 0);

  return {
    media: Math.round((soma / notas.length) * 10) / 10,
    qtd: notas.length,
    autores,
  };
}

export function listaDoTipo(
  perfil: PadrinhoPerfilPublico,
  tipo: TipoTop
): string[] {
  if (tipo === "bandas") return perfil.top_bandas;
  if (tipo === "albuns") return perfil.top_albuns;
  return perfil.top_musicas;
}

const PAGINA_TOP_NOTAS = 1000;

async function listarNotasRecebidas(
  alvoId?: string
): Promise<{ alvo_id: string; nota: number }[] | null> {
  const supabase = getSupabase();
  const linhas: { alvo_id: string; nota: number }[] = [];

  for (let from = 0; ; from += PAGINA_TOP_NOTAS) {
    let query = supabase
      .from("top_notas")
      .select("alvo_id, nota")
      .order("id", { ascending: true })
      .range(from, from + PAGINA_TOP_NOTAS - 1);
    if (alvoId) query = query.eq("alvo_id", alvoId);

    const { data, error } = await query;
    if (error) {
      if (!tabelaTopNotasAusente(error)) console.error(error);
      return null;
    }

    for (const linha of data ?? []) {
      linhas.push({
        alvo_id: String(linha.alvo_id),
        nota: Number(linha.nota),
      });
    }
    if ((data ?? []).length < PAGINA_TOP_NOTAS) break;
  }

  return linhas;
}

async function listarPadrinhosAtivos(): Promise<{ id: string; nome: string }[]> {
  const supabase = getSupabase();
  const out: { id: string; nome: string }[] = [];

  for (let from = 0; ; from += PAGINA_TOP_NOTAS) {
    const { data, error } = await supabase
      .from("padrinhos")
      .select("id, nome")
      .eq("ativo", true)
      .order("id", { ascending: true })
      .range(from, from + PAGINA_TOP_NOTAS - 1);
    if (error) {
      console.error(error);
      return out;
    }
    for (const linha of data ?? []) {
      if (linha.id && linha.nome) {
        out.push({ id: String(linha.id), nome: String(linha.nome) });
      }
    }
    if ((data ?? []).length < PAGINA_TOP_NOTAS) break;
  }

  return out;
}

export async function carregarMediaRecebidaTops(
  alvoId: string
): Promise<MediaPerfil> {
  const linhas = await listarNotasRecebidas(alvoId);
  if (!linhas) return { media: null, qtd: 0 };
  return mediaRecebidaTops(linhas.map((linha) => linha.nota));
}

export async function carregarRankingMediasTops(): Promise<RankingMediasTops> {
  const [linhas, padrinhos] = await Promise.all([
    listarNotasRecebidas(),
    listarPadrinhosAtivos(),
  ]);
  if (!linhas) return { maiores: [], menores: [] };
  return montarRankingMediasTops(linhas, padrinhos);
}
