import { getSupabase } from "./supabase";
import {
  mediaRecebidaTops,
  montarRankingMediasTops,
  type MediaPerfil,
  type RankingMediasTops,
} from "./media-perfil";
import {
  calcularCompatibilidade,
  chaveVotoBatalha,
  extremosCompatibilidade,
  type Compatibilidade,
  type PerfilComparavel,
} from "./compatibilidade";
import {
  carregarPerfilPublico,
  type PadrinhoPerfilPublico,
} from "./padrinhos-perfil";
import {
  acharAlbumCatalogo,
  colunaNicknameAusente,
  limparTopLista,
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

function paraComparacao(
  perfil: PadrinhoPerfilPublico,
  votosBatalha: string[] = []
): PerfilComparavel {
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
    votos_batalha: votosBatalha,
  };
}

function tabelaBatalhaVotosAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42P01" || err?.code === "PGRST205") {
    return /batalha_votos/i.test(mensagem);
  }
  return /relation ["']?public\.batalha_votos|Could not find the table .*batalha_votos/i.test(
    mensagem
  );
}

async function listarVotosBatalhaDe(padrinhoId: string): Promise<string[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("batalha_votos")
    .select("confronto_id, item_id")
    .eq("padrinho_id", padrinhoId);
  if (error) {
    if (!tabelaBatalhaVotosAusente(error)) console.error(error);
    return [];
  }
  return (data ?? []).map((row) =>
    chaveVotoBatalha(String(row.confronto_id), String(row.item_id))
  );
}

async function listarVotosBatalhaPorPadrinho(): Promise<Map<string, string[]>> {
  const supabase = getSupabase();
  const porPadrinho = new Map<string, string[]>();
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await supabase
      .from("batalha_votos")
      .select("padrinho_id, confronto_id, item_id")
      .range(from, from + pageSize - 1);
    if (error) {
      if (!tabelaBatalhaVotosAusente(error)) console.error(error);
      break;
    }
    if (!data?.length) break;
    for (const row of data) {
      const chave = chaveVotoBatalha(
        String(row.confronto_id),
        String(row.item_id)
      );
      const lista = porPadrinho.get(row.padrinho_id) ?? [];
      lista.push(chave);
      porPadrinho.set(row.padrinho_id, lista);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return porPadrinho;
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
  const [catalogo, votosVisitante, votosAlvo] = await Promise.all([
    precisaCatalogo ? listarAlbunsCatalogo() : Promise.resolve([] as AlbumCatalogoRef[]),
    listarVotosBatalhaDe(visitanteId),
    listarVotosBatalhaDe(alvo.id),
  ]);
  return calcularCompatibilidade(
    paraComparacao(visitante, votosVisitante),
    paraComparacao(alvo, votosAlvo),
    catalogo
  );
}

export type PadrinhoCompatRank = {
  id: string;
  nome: string;
  nickname: string | null;
  foto_url: string | null;
  papel: PapelPadrinho | null;
  percentual: number;
};

export type ExtremosCompatibilidade = {
  mais: PadrinhoCompatRank[];
  menos: PadrinhoCompatRank[];
};

type PadrinhoParaCompat = {
  id: string;
  nome: string;
  nickname: string | null;
  foto_url: string | null;
  papel: PapelPadrinho | null;
  top_bandas: string[];
  top_albuns: string[];
  top_musicas: string[];
};

async function listarPadrinhosParaCompat(): Promise<PadrinhoParaCompat[]> {
  const supabase = getSupabase();
  let data: Record<string, unknown>[] | null = null;
  let error: { message?: string } | null = null;

  const primeira = await supabase
    .from("padrinhos")
    .select(
      "id, nome, nickname, foto_url, papel, top_bandas, top_albuns, top_musicas"
    )
    .eq("ativo", true);
  data = primeira.data as Record<string, unknown>[] | null;
  error = primeira.error;
  if (error && /papel/i.test(error.message ?? "")) {
    const semPapel = await supabase
      .from("padrinhos")
      .select(
        "id, nome, nickname, foto_url, top_bandas, top_albuns, top_musicas"
      )
      .eq("ativo", true);
    data = semPapel.data as Record<string, unknown>[] | null;
    error = semPapel.error;
  }
  if (error && colunaNicknameAusente(error)) {
    const semNick = await supabase
      .from("padrinhos")
      .select("id, nome, foto_url, papel, top_bandas, top_albuns, top_musicas")
      .eq("ativo", true);
    data = semNick.data as Record<string, unknown>[] | null;
    error = semNick.error;
  }
  if (error) {
    console.error(error);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: String(row.id),
    nome: String(row.nome ?? "Padrinho"),
    nickname:
      typeof row.nickname === "string" && row.nickname.trim()
        ? row.nickname.trim()
        : null,
    foto_url: typeof row.foto_url === "string" ? row.foto_url : null,
    papel: normalizarPapel(row.papel),
    top_bandas: limparTopLista(row.top_bandas),
    top_albuns: limparTopLista(row.top_albuns),
    top_musicas: limparTopLista(row.top_musicas),
  }));
}

async function listarNotasPorPadrinho(): Promise<
  Map<string, PerfilComparavel["albuns"]>
> {
  const supabase = getSupabase();
  const porPadrinho = new Map<string, PerfilComparavel["albuns"]>();
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await supabase
      .from("votos")
      .select("padrinho_id, nota, albuns(slug, banda, album, ativo)")
      .range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    for (const row of data) {
      const raw = row.albuns as
        | { slug: string; banda: string; album: string; ativo: boolean }
        | { slug: string; banda: string; album: string; ativo: boolean }[]
        | null;
      const album = Array.isArray(raw) ? raw[0] : raw;
      if (!album?.slug || album.ativo === false) continue;
      const lista = porPadrinho.get(row.padrinho_id) ?? [];
      lista.push({
        slug: album.slug,
        banda: album.banda,
        album: album.album,
        nota: Number(row.nota),
      });
      porPadrinho.set(row.padrinho_id, lista);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return porPadrinho;
}

export async function carregarExtremosCompatibilidade(
  alvo: PadrinhoPerfilPublico
): Promise<ExtremosCompatibilidade> {
  const vazio: ExtremosCompatibilidade = { mais: [], menos: [] };
  const outros = (await listarPadrinhosParaCompat()).filter(
    (p) => p.id !== alvo.id
  );
  if (!outros.length) return vazio;

  const [notas, catalogo, votosBatalha] = await Promise.all([
    listarNotasPorPadrinho(),
    outros.some((p) => p.top_albuns.length) || alvo.top_albuns.length
      ? listarAlbunsCatalogo()
      : Promise.resolve([] as AlbumCatalogoRef[]),
    listarVotosBatalhaPorPadrinho(),
  ]);

  const eu = paraComparacao(alvo, votosBatalha.get(alvo.id) ?? []);
  const pontuados: PadrinhoCompatRank[] = [];
  for (const outro of outros) {
    const top_albuns_slug = outro.top_albuns.map(
      (item) => acharAlbumCatalogo(item, catalogo)?.slug ?? null
    );
    const comp = calcularCompatibilidade(
      eu,
      {
        top_bandas: outro.top_bandas,
        top_albuns: outro.top_albuns,
        top_albuns_slug,
        top_musicas: outro.top_musicas,
        albuns: notas.get(outro.id) ?? [],
        votos_batalha: votosBatalha.get(outro.id) ?? [],
      },
      catalogo
    );
    if (!comp) continue;
    pontuados.push({
      id: outro.id,
      nome: outro.nome,
      nickname: outro.nickname,
      foto_url: outro.foto_url,
      papel: outro.papel,
      percentual: comp.percentual,
    });
  }
  return extremosCompatibilidade(pontuados);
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
