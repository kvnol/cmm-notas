import { getSupabase } from "./supabase";
import {
  acharAlbumCatalogo,
  colunaPerfilAusente,
  ehUuid,
  lerRedes,
  mediaDasNotas,
  TOP_LIMITE,
  type AlbumCatalogoRef,
  type AlbumNotaPadrinho,
  type PadrinhoPerfilEditavel,
  type PadrinhoPerfilPublico,
  type PadrinhoResumo,
  type RedesSociais,
} from "./padrinhos-perfil-shared";

export {
  colunaPerfilAusente,
  ehUuid,
  fotoValida,
  iniciaisNome,
  lerRedes,
  limparTopLista,
  TOP_LIMITE,
  normalizarLink,
  perfilHref,
  prepararRedes,
} from "./padrinhos-perfil-shared";
export type {
  AlbumNotaPadrinho,
  LinkRede,
  PadrinhoPerfilEditavel,
  PadrinhoPerfilPublico,
  PadrinhoResumo,
  RedesSociais,
} from "./padrinhos-perfil-shared";

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

function asTopLista(v: unknown): string[] {
  return asStringArray(v).slice(0, TOP_LIMITE);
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

function asRedes(v: unknown): RedesSociais {
  return lerRedes(v);
}

type AlbumJoin = {
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  ativo: boolean;
};

function mapAlbumNota(row: {
  nota: number | string;
  atualizado_em: string;
  albuns: AlbumJoin | AlbumJoin[] | null;
}): AlbumNotaPadrinho | null {
  const a = Array.isArray(row.albuns) ? row.albuns[0] : row.albuns;
  if (!a?.slug || a.ativo === false) return null;
  return {
    slug: a.slug,
    banda: a.banda,
    album: a.album,
    capa_url: a.capa_url,
    nota: Number(row.nota),
    atualizado_em: row.atualizado_em,
  };
}

async function contarVotosPorPadrinho(): Promise<Map<string, number>> {
  const supabase = getSupabase();
  const map = new Map<string, number>();
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await supabase
      .from("votos")
      .select("padrinho_id")
      .range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    for (const v of data) {
      map.set(v.padrinho_id, (map.get(v.padrinho_id) ?? 0) + 1);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return map;
}

export async function listarPadrinhosPublicos(): Promise<PadrinhoResumo[]> {
  const supabase = getSupabase();
  let rows: Array<{ id: string; nome: string; foto_url?: string | null }> = [];

  const comFoto = await supabase
    .from("padrinhos")
    .select("id, nome, foto_url")
    .eq("ativo", true)
    .order("nome", { ascending: true });

  if (comFoto.error && colunaPerfilAusente(comFoto.error)) {
    const basico = await supabase
      .from("padrinhos")
      .select("id, nome")
      .eq("ativo", true)
      .order("nome", { ascending: true });
    if (basico.error) throw basico.error;
    rows = basico.data ?? [];
  } else if (comFoto.error) {
    throw comFoto.error;
  } else {
    rows = comFoto.data ?? [];
  }

  const contagem = await contarVotosPorPadrinho();
  return rows.map((p) => ({
    id: p.id,
    nome: p.nome,
    foto_url: p.foto_url ?? null,
    qtd_notas: contagem.get(p.id) ?? 0,
  }));
}

export async function listarUltimosPadrinhosNota(
  limite = 16
): Promise<PadrinhoResumo[]> {
  const supabase = getSupabase();
  const selectComFoto =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, foto_url, ativo)";
  const selectBasico =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, ativo)";

  type VotoRecente = {
    padrinho_id: string;
    padrinhos:
      | { id: string; nome: string; foto_url?: string | null; ativo: boolean }
      | { id: string; nome: string; foto_url?: string | null; ativo: boolean }[]
      | null;
  };
  let data: VotoRecente[] = [];

  const comFoto = await supabase
    .from("votos")
    .select(selectComFoto)
    .eq("padrinhos.ativo", true)
    .order("atualizado_em", { ascending: false })
    .limit(80);

  if (comFoto.error && colunaPerfilAusente(comFoto.error)) {
    const basico = await supabase
      .from("votos")
      .select(selectBasico)
      .eq("padrinhos.ativo", true)
      .order("atualizado_em", { ascending: false })
      .limit(80);
    if (basico.error) {
      console.error(basico.error);
      return [];
    }
    data = (basico.data ?? []) as unknown as VotoRecente[];
  } else if (comFoto.error) {
    console.error(comFoto.error);
    return [];
  } else {
    data = (comFoto.data ?? []) as unknown as VotoRecente[];
  }

  const seen = new Set<string>();
  const out: PadrinhoResumo[] = [];
  for (const row of data) {
    const p = Array.isArray(row.padrinhos) ? row.padrinhos[0] : row.padrinhos;
    if (!p?.id || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({
      id: p.id,
      nome: p.nome,
      foto_url: p.foto_url ?? null,
    });
    if (out.length >= limite) break;
  }
  return out;
}

export async function carregarPerfilPublico(
  id: string
): Promise<PadrinhoPerfilPublico | null> {
  if (!ehUuid(id)) return null;
  const supabase = getSupabase();

  const comPerfil = await supabase
    .from("padrinhos")
    .select(
      "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas"
    )
    .eq("id", id)
    .maybeSingle();

  let padrinho: {
    id: string;
    nome: string;
    ativo: boolean;
    criado_em: string;
    foto_url?: string | null;
    redes?: unknown;
    top_bandas?: unknown;
    top_albuns?: unknown;
    top_musicas?: unknown;
  } | null = null;

  if (comPerfil.error && colunaPerfilAusente(comPerfil.error)) {
    const basico = await supabase
      .from("padrinhos")
      .select("id, nome, ativo, criado_em")
      .eq("id", id)
      .maybeSingle();
    if (basico.error || !basico.data) return null;
    padrinho = basico.data;
  } else if (comPerfil.error || !comPerfil.data) {
    return null;
  } else {
    padrinho = comPerfil.data;
  }

  if (!padrinho.ativo) return null;

  const { data: votosRaw } = await supabase
    .from("votos")
    .select("nota, atualizado_em, albuns(slug, banda, album, capa_url, ativo)")
    .eq("padrinho_id", id)
    .order("atualizado_em", { ascending: false });

  const albuns = (votosRaw ?? [])
    .map((v) =>
      mapAlbumNota({
        nota: v.nota,
        atualizado_em: v.atualizado_em,
        albuns: v.albuns as AlbumJoin | AlbumJoin[] | null,
      })
    )
    .filter((a): a is AlbumNotaPadrinho => a != null);

  let maior_nota: number | null = null;
  let menor_nota: number | null = null;
  for (const a of albuns) {
    if (maior_nota == null || a.nota > maior_nota) maior_nota = a.nota;
    if (menor_nota == null || a.nota < menor_nota) menor_nota = a.nota;
  }

  const albuns_maior =
    maior_nota == null ? [] : albuns.filter((a) => a.nota === maior_nota);
  const albuns_menor =
    menor_nota == null ? [] : albuns.filter((a) => a.nota === menor_nota);

  const top_albuns = asTopLista(padrinho.top_albuns);
  const catalogo = top_albuns.length ? await listarAlbunsCatalogo() : [];

  return {
    id: padrinho.id,
    nome: padrinho.nome,
    foto_url: padrinho.foto_url ?? null,
    redes: asRedes(padrinho.redes),
    top_bandas: asTopLista(padrinho.top_bandas),
    top_albuns,
    top_albuns_slug: top_albuns.map(
      (item) => acharAlbumCatalogo(item, catalogo)?.slug ?? null
    ),
    top_musicas: asTopLista(padrinho.top_musicas),
    criado_em: padrinho.criado_em,
    qtd_notas: albuns.length,
    media_notas: mediaDasNotas(albuns.map((a) => a.nota)),
    maior_nota,
    menor_nota,
    albuns_maior,
    albuns_menor,
    albuns,
  };
}

export async function carregarPerfilEditavel(
  id: string
): Promise<PadrinhoPerfilEditavel | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .select(
      "id, nome, ativo, foto_url, redes, top_bandas, top_albuns, top_musicas"
    )
    .eq("id", id)
    .maybeSingle();

  if (error && colunaPerfilAusente(error)) {
    const basico = await supabase
      .from("padrinhos")
      .select("id, nome, ativo")
      .eq("id", id)
      .maybeSingle();
    if (!basico.data?.ativo) return null;
    return {
      id: basico.data.id,
      nome: basico.data.nome,
      foto_url: null,
      redes: [],
      top_bandas: [],
      top_albuns: [],
      top_musicas: [],
    };
  }

  if (error || !data?.ativo) return null;
  return {
    id: data.id,
    nome: data.nome,
    foto_url: data.foto_url ?? null,
    redes: asRedes(data.redes),
    top_bandas: asTopLista(data.top_bandas),
    top_albuns: asTopLista(data.top_albuns),
    top_musicas: asTopLista(data.top_musicas),
  };
}
