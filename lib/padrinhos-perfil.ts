import { contarProgramasCaster } from "./casters";
import { getSupabase } from "./supabase";
import {
  acharAlbumCatalogo,
  colunaNicknameAusente,
  colunaPerfilAusente,
  decodificarChavePerfil,
  ehUuid,
  lerRedes,
  mediaDasNotas,
  normalizarNickname,
  normalizarPapel,
  TOP_LIMITE,
  type AlbumCatalogoRef,
  type AlbumNotaPadrinho,
  type PadrinhoPerfilEditavel,
  type PadrinhoPerfilPublico,
  type PadrinhoResumo,
  type RedesSociais,
} from "./padrinhos-perfil-shared";

export {
  colunaNicknameAusente,
  colunaPerfilAusente,
  ehUuid,
  fotoValida,
  iniciaisNome,
  lerRedes,
  limparTopLista,
  nicknameValido,
  TOP_LIMITE,
  normalizarLink,
  normalizarNickname,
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
      .select("slug, banda, album, generos")
      .eq("ativo", true)
      .range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    for (const row of data) {
      if (row.slug && row.banda && row.album) {
        out.push({
          slug: row.slug,
          banda: row.banda,
          album: row.album,
          generos: Array.isArray(row.generos)
            ? row.generos.filter(
                (g: unknown): g is string =>
                  typeof g === "string" && g.trim().length > 0
              )
            : [],
        });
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
  let rows: Array<{
    id: string;
    nome: string;
    foto_url?: string | null;
    nickname?: string | null;
    papel?: string | null;
    eh_caster?: boolean | null;
  }> = [];

  let comFoto = await supabase
    .from("padrinhos")
    .select("id, nome, foto_url, nickname, papel, eh_caster")
    .eq("ativo", true)
    .order("nome", { ascending: true });

  if (comFoto.error && /eh_caster/i.test(comFoto.error.message ?? "")) {
    comFoto = (await supabase
      .from("padrinhos")
      .select("id, nome, foto_url, nickname, papel")
      .eq("ativo", true)
      .order("nome", { ascending: true })) as typeof comFoto;
  }

  let legadoAdmin = false;
  if (comFoto.error && /papel/i.test(comFoto.error.message ?? "")) {
    const comAdmin = await supabase
      .from("padrinhos")
      .select("id, nome, foto_url, nickname, admin")
      .eq("ativo", true)
      .order("nome", { ascending: true });
    if (!comAdmin.error) {
      rows = (comAdmin.data ?? []).map((p) => ({
        ...p,
        papel: p.admin ? "editor" : null,
      }));
      legadoAdmin = true;
    } else {
      comFoto = (await supabase
        .from("padrinhos")
        .select("id, nome, foto_url, nickname")
        .eq("ativo", true)
        .order("nome", { ascending: true })) as typeof comFoto;
    }
  }

  if (!legadoAdmin) {
    if (comFoto.error && colunaNicknameAusente(comFoto.error)) {
      comFoto = (await supabase
        .from("padrinhos")
        .select("id, nome, foto_url")
        .eq("ativo", true)
        .order("nome", { ascending: true })) as typeof comFoto;
    }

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
  }

  const contagem = await contarVotosPorPadrinho();
  return rows.map((p) => ({
    id: p.id,
    nome: p.nome,
    foto_url: p.foto_url ?? null,
    nickname:
      typeof p.nickname === "string" && p.nickname.trim()
        ? p.nickname.trim()
        : null,
    papel: normalizarPapel(p.papel),
    eh_caster: Boolean(p.eh_caster),
    qtd_notas: contagem.get(p.id) ?? 0,
  }));
}

export async function listarUltimosPadrinhosNota(
  limite = 16
): Promise<PadrinhoResumo[]> {
  const supabase = getSupabase();
  const selectComCaster =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, foto_url, nickname, papel, eh_caster, ativo)";
  const selectComPapel =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, foto_url, nickname, papel, ativo)";
  const selectComNick =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, foto_url, nickname, ativo)";
  const selectComFoto =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, foto_url, ativo)";
  const selectBasico =
    "padrinho_id, atualizado_em, padrinhos!inner(id, nome, ativo)";

  type VotoRecente = {
    padrinho_id: string;
    padrinhos:
      | {
          id: string;
          nome: string;
          foto_url?: string | null;
          nickname?: string | null;
          papel?: string | null;
          eh_caster?: boolean | null;
          ativo: boolean;
        }
      | {
          id: string;
          nome: string;
          foto_url?: string | null;
          nickname?: string | null;
          papel?: string | null;
          eh_caster?: boolean | null;
          ativo: boolean;
        }[]
      | null;
  };
  let data: VotoRecente[] = [];

  let comFoto = await supabase
    .from("votos")
    .select(selectComCaster)
    .eq("padrinhos.ativo", true)
    .order("atualizado_em", { ascending: false })
    .limit(80);

  if (comFoto.error && /eh_caster/i.test(comFoto.error.message ?? "")) {
    comFoto = (await supabase
      .from("votos")
      .select(selectComPapel)
      .eq("padrinhos.ativo", true)
      .order("atualizado_em", { ascending: false })
      .limit(80)) as typeof comFoto;
  }

  if (comFoto.error && /papel/i.test(comFoto.error.message ?? "")) {
    comFoto = (await supabase
      .from("votos")
      .select(selectComNick)
      .eq("padrinhos.ativo", true)
      .order("atualizado_em", { ascending: false })
      .limit(80)) as typeof comFoto;
  }

  if (comFoto.error && colunaNicknameAusente(comFoto.error)) {
    comFoto = (await supabase
      .from("votos")
      .select(selectComFoto)
      .eq("padrinhos.ativo", true)
      .order("atualizado_em", { ascending: false })
      .limit(80)) as typeof comFoto;
  }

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
      nickname:
        typeof p.nickname === "string" && p.nickname.trim()
          ? p.nickname.trim()
          : null,
      papel: normalizarPapel(p.papel),
      eh_caster: Boolean(p.eh_caster),
    });
    if (out.length >= limite) break;
  }
  return out;
}

export async function resolverIdPadrinho(chave: string): Promise<string | null> {
  const valor = decodificarChavePerfil(chave);
  if (!valor) return null;
  if (ehUuid(valor)) return valor;

  const nickname = normalizarNickname(valor);
  if (!nickname) return null;

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("padrinhos")
    .select("id")
    .eq("nickname", nickname)
    .eq("ativo", true)
    .maybeSingle();

  if (error) {
    if (!colunaNicknameAusente(error)) console.error(error);
    return null;
  }
  return data?.id ?? null;
}

const SELECT_PERFIL =
  "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname, papel, eh_caster";
const SELECT_PERFIL_SEM_CASTER =
  "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname, papel";
const SELECT_PERFIL_SEM_PAPEL =
  "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname";
const SELECT_PERFIL_SEM_NICK =
  "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas";

export async function carregarPerfilPublico(
  chave: string
): Promise<PadrinhoPerfilPublico | null> {
  const id = await resolverIdPadrinho(chave);
  if (!id) return null;
  const supabase = getSupabase();

  let padrinho: {
    id: string;
    nome: string;
    ativo: boolean;
    criado_em: string;
    foto_url?: string | null;
    nickname?: string | null;
    papel?: string | null;
    eh_caster?: boolean | null;
    redes?: unknown;
    top_bandas?: unknown;
    top_albuns?: unknown;
    top_musicas?: unknown;
  } | null = null;

  const comPerfil = await supabase
    .from("padrinhos")
    .select(SELECT_PERFIL)
    .eq("id", id)
    .maybeSingle();

  if (!comPerfil.error && comPerfil.data) {
    padrinho = comPerfil.data;
  } else if (
    comPerfil.error &&
    /eh_caster/i.test(comPerfil.error.message ?? "")
  ) {
    const semCaster = await supabase
      .from("padrinhos")
      .select(SELECT_PERFIL_SEM_CASTER)
      .eq("id", id)
      .maybeSingle();
    if (!semCaster.error && semCaster.data) {
      padrinho = semCaster.data;
    } else if (
      semCaster.error &&
      /papel/i.test(semCaster.error.message ?? "")
    ) {
      // cai no fluxo legado de papel abaixo via reconsulta
      const legado = await supabase
        .from("padrinhos")
        .select(SELECT_PERFIL_SEM_PAPEL)
        .eq("id", id)
        .maybeSingle();
      if (!legado.error && legado.data) padrinho = legado.data;
      else return null;
    } else {
      return null;
    }
  } else if (comPerfil.error && /papel/i.test(comPerfil.error.message ?? "")) {
    const comAdmin = await supabase
      .from("padrinhos")
      .select(
        "id, nome, ativo, criado_em, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname, admin"
      )
      .eq("id", id)
      .maybeSingle();
    if (!comAdmin.error && comAdmin.data) {
      padrinho = {
        ...comAdmin.data,
        papel: comAdmin.data.admin ? "editor" : null,
      };
    } else {
      const semPapel = await supabase
        .from("padrinhos")
        .select(SELECT_PERFIL_SEM_PAPEL)
        .eq("id", id)
        .maybeSingle();
      if (semPapel.error && colunaNicknameAusente(semPapel.error)) {
        const semNick = await supabase
          .from("padrinhos")
          .select(SELECT_PERFIL_SEM_NICK)
          .eq("id", id)
          .maybeSingle();
        if (semNick.error && colunaPerfilAusente(semNick.error)) {
          const basico = await supabase
            .from("padrinhos")
            .select("id, nome, ativo, criado_em")
            .eq("id", id)
            .maybeSingle();
          if (basico.error || !basico.data) return null;
          padrinho = basico.data;
        } else if (semNick.error || !semNick.data) {
          return null;
        } else {
          padrinho = semNick.data;
        }
      } else if (semPapel.error || !semPapel.data) {
        return null;
      } else {
        padrinho = semPapel.data;
      }
    }
  } else if (comPerfil.error && colunaNicknameAusente(comPerfil.error)) {
    const semNick = await supabase
      .from("padrinhos")
      .select(SELECT_PERFIL_SEM_NICK)
      .eq("id", id)
      .maybeSingle();
    if (semNick.error || !semNick.data) return null;
    padrinho = semNick.data;
  } else if (comPerfil.error && colunaPerfilAusente(comPerfil.error)) {
    const basico = await supabase
      .from("padrinhos")
      .select("id, nome, ativo, criado_em")
      .eq("id", id)
      .maybeSingle();
    if (basico.error || !basico.data) return null;
    padrinho = basico.data;
  } else {
    return null;
  }

  if (!padrinho.ativo) return null;

  // Pagina: PostgREST limita ~1000 linhas por request; power users não podem
  // truncar notas e distorcer compatibilidade / perfil.
  const votosRaw: {
    nota: number | string;
    atualizado_em: string;
    albuns: AlbumJoin | AlbumJoin[] | null;
  }[] = [];
  {
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const { data, error } = await supabase
        .from("votos")
        .select(
          "nota, atualizado_em, albuns(slug, banda, album, capa_url, ativo)"
        )
        .eq("padrinho_id", id)
        .order("atualizado_em", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error || !data?.length) break;
      for (const v of data) {
        votosRaw.push({
          nota: v.nota,
          atualizado_em: v.atualizado_em,
          albuns: v.albuns as AlbumJoin | AlbumJoin[] | null,
        });
      }
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  const albuns = votosRaw
    .map((v) =>
      mapAlbumNota({
        nota: v.nota,
        atualizado_em: v.atualizado_em,
        albuns: v.albuns,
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
  const qtd_programas_caster = await contarProgramasCaster(padrinho.id);

  return {
    id: padrinho.id,
    nome: padrinho.nome,
    nickname:
      typeof padrinho.nickname === "string" && padrinho.nickname.trim()
        ? padrinho.nickname.trim()
        : null,
    foto_url: padrinho.foto_url ?? null,
    papel: normalizarPapel(padrinho.papel),
    eh_caster: Boolean(padrinho.eh_caster) || qtd_programas_caster > 0,
    qtd_programas_caster,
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
  let consulta = await supabase
    .from("padrinhos")
    .select(
      "id, nome, ativo, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname, papel"
    )
    .eq("id", id)
    .maybeSingle();

  if (consulta.error && /papel/i.test(consulta.error.message ?? "")) {
    consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, ativo, foto_url, redes, top_bandas, top_albuns, top_musicas, nickname"
      )
      .eq("id", id)
      .maybeSingle();
  }

  if (consulta.error && colunaNicknameAusente(consulta.error)) {
    consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, ativo, foto_url, redes, top_bandas, top_albuns, top_musicas"
      )
      .eq("id", id)
      .maybeSingle();
  }

  const { data, error } = consulta;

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
      nickname: null,
      foto_url: null,
      papel: null,
      redes: [],
      top_bandas: [],
      top_albuns: [],
      top_musicas: [],
    };
  }

  if (error || !data?.ativo) return null;
  const nickname =
    "nickname" in data && typeof data.nickname === "string" && data.nickname.trim()
      ? data.nickname.trim()
      : null;
  return {
    id: data.id,
    nome: data.nome,
    nickname,
    foto_url: data.foto_url ?? null,
    papel: normalizarPapel("papel" in data ? data.papel : null),
    redes: asRedes(data.redes),
    top_bandas: asTopLista(data.top_bandas),
    top_albuns: asTopLista(data.top_albuns),
    top_musicas: asTopLista(data.top_musicas),
  };
}
