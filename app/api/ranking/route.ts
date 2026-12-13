import { NextResponse } from "next/server";
import {
  montarRankingPadrinhos,
  montarRankingSeguidores,
  type AlbumRanking,
  type SeguidorLinha,
  type VotoPadrinho,
} from "@/lib/ranking";
import { colunaNicknameAusente } from "@/lib/padrinhos-perfil-shared";
import { colunaSeguindoAusente } from "@/lib/seguir";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { carregarRankingMediasTops } from "@/lib/top-notas";

export const dynamic = "force-dynamic";
export const revalidate = 120;

const SELECT_COM_GENEROS =
  "id, slug, banda, album, episodio, capa_url, nota_podcast, media_padrinhos, qtd_votos, ano, genero, generos";
const SELECT_SEM_GENEROS =
  "id, slug, banda, album, episodio, capa_url, nota_podcast, media_padrinhos, qtd_votos, ano, genero";
const SELECT_ALBUNS_COM_GENEROS =
  "id, slug, banda, album, episodio, capa_url, nota_podcast, ano, genero, generos";
const SELECT_ALBUNS_SEM_GENEROS =
  "id, slug, banda, album, episodio, capa_url, nota_podcast, ano, genero";

function normalizarGeneros(a: {
  generos?: string[] | null;
  genero?: string | null;
}): string[] {
  if (Array.isArray(a.generos) && a.generos.length) {
    return a.generos.filter((g) => typeof g === "string" && g.trim());
  }
  if (a.genero?.trim()) return [a.genero.trim()];
  return [];
}

function normalizarAlbumRanking(a: {
  id: string;
  slug: string;
  banda: string;
  album: string;
  episodio: number | null;
  capa_url: string | null;
  nota_podcast: number | string;
  media_padrinhos?: number | string | null;
  qtd_votos?: number | string | null;
  ano?: number | null;
  genero?: string | null;
  generos?: string[] | null;
}): AlbumRanking {
  const generos = normalizarGeneros(a);
  return {
    id: a.id,
    slug: a.slug,
    banda: a.banda,
    album: a.album,
    episodio: a.episodio,
    capa_url: a.capa_url,
    nota_podcast: Number(a.nota_podcast),
    media_padrinhos:
      a.media_padrinhos == null ? null : Number(a.media_padrinhos),
    qtd_votos: Number(a.qtd_votos) || 0,
    ano: a.ano ?? null,
    genero: generos[0] ?? a.genero ?? null,
    generos,
  };
}

function colunaAusente(err: { message?: string } | null): boolean {
  const msg = err?.message ?? "";
  return /column .* does not exist/i.test(msg) || /generos/i.test(msg);
}

async function enriquecerComVotos(
  albuns: AlbumRanking[]
): Promise<AlbumRanking[]> {
  const supabase = getSupabase();
  const { data: votos } = await supabase.from("votos").select("album_id, nota");
  const byAlbum = new Map<string, number[]>();
  for (const v of votos ?? []) {
    const arr = byAlbum.get(v.album_id) ?? [];
    arr.push(Number(v.nota));
    byAlbum.set(v.album_id, arr);
  }
  for (const a of albuns) {
    const notas = byAlbum.get(a.id) ?? [];
    a.qtd_votos = notas.length;
    a.media_padrinhos = notas.length
      ? Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10
      : null;
  }
  return albuns;
}

async function carregarAlbuns(): Promise<AlbumRanking[]> {
  const supabase = getSupabase();

  // 1) View com generos
  {
    const { data, error } = await supabase
      .from("albuns_com_stats")
      .select(SELECT_COM_GENEROS)
      .eq("ativo", true);
    if (!error) return (data ?? []).map((a) => normalizarAlbumRanking(a));
    if (!colunaAusente(error)) {
      console.error(error);
    }
  }

  // 2) View sem generos (migrate-generos ainda não rodou / view antiga)
  {
    const { data, error } = await supabase
      .from("albuns_com_stats")
      .select(SELECT_SEM_GENEROS)
      .eq("ativo", true);
    if (!error) return (data ?? []).map((a) => normalizarAlbumRanking(a));
    console.error(error);
  }

  // 3) Tabela albuns (+ votos manuais)
  {
    const comGeneros = await supabase
      .from("albuns")
      .select(SELECT_ALBUNS_COM_GENEROS)
      .eq("ativo", true);
    const semGeneros = comGeneros.error
      ? await supabase
          .from("albuns")
          .select(SELECT_ALBUNS_SEM_GENEROS)
          .eq("ativo", true)
      : null;
    const res = comGeneros.error ? semGeneros : comGeneros;
    if (res && !res.error) {
      const base = (res.data ?? []).map((row) =>
        normalizarAlbumRanking({
          ...(row as unknown as Parameters<typeof normalizarAlbumRanking>[0]),
          media_padrinhos: null,
          qtd_votos: 0,
        })
      );
      return enriquecerComVotos(base);
    }
    if (comGeneros.error && !colunaAusente(comGeneros.error)) {
      console.error(comGeneros.error);
    }
    if (semGeneros?.error) console.error(semGeneros.error);
  }

  throw new Error("Não foi possível carregar álbuns para o ranking.");
}

async function carregarVotosPadrinhos(): Promise<VotoPadrinho[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("votos")
    .select("nota, padrinho_id, padrinhos!inner(id, nome, ativo)")
    .eq("padrinhos.ativo", true);

  if (error) {
    console.error(error);
    return [];
  }

  return (data ?? []).flatMap((v) => {
    const p = v.padrinhos as unknown as
      | { id: string; nome: string; ativo: boolean }
      | { id: string; nome: string; ativo: boolean }[]
      | null;
    const padrinho = Array.isArray(p) ? p[0] : p;
    if (!padrinho?.id || !padrinho.nome) return [];
    return [
      {
        padrinho_id: padrinho.id,
        nome: padrinho.nome,
        nota: Number(v.nota),
      },
    ];
  });
}

async function carregarSeguidores(): Promise<SeguidorLinha[]> {
  const supabase = getSupabase();
  let res = await supabase
    .from("seguindo")
    .select("seguido_id, padrinhos!seguido_id(id, nome, nickname, ativo)");
  if (res.error && colunaNicknameAusente(res.error)) {
    res = await supabase
      .from("seguindo")
      .select("seguido_id, padrinhos!seguido_id(id, nome, ativo)");
  }

  const { data, error } = res;
  if (error) {
    if (!colunaSeguindoAusente(error)) console.error(error);
    return [];
  }

  return (data ?? []).flatMap((row) => {
    const p = row.padrinhos as unknown as
      | { id: string; nome: string; nickname?: string | null; ativo: boolean }
      | { id: string; nome: string; nickname?: string | null; ativo: boolean }[]
      | null;
    const padrinho = Array.isArray(p) ? p[0] : p;
    if (!padrinho?.id || !padrinho.nome || padrinho.ativo === false) return [];
    return [
      {
        seguido_id: padrinho.id,
        nome: padrinho.nome,
        nickname: padrinho.nickname ?? null,
      },
    ];
  });
}

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({
        albuns: [],
        padrinhos: {
          mais_notas: [],
          maiores_medias: [],
          menores_medias: [],
          mais_seguidores: [],
        },
        medias_tops: {
          maiores: [],
          menores: [],
        },
        aviso: "Supabase não configurado.",
      });
    }

    const [albuns, votos, mediasTops, seguidores] = await Promise.all([
      carregarAlbuns(),
      carregarVotosPadrinhos(),
      carregarRankingMediasTops(),
      carregarSeguidores(),
    ]);

    return NextResponse.json(
      {
        albuns,
        padrinhos: {
          ...montarRankingPadrinhos(votos),
          mais_seguidores: montarRankingSeguidores(seguidores),
        },
        medias_tops: mediasTops,
      },
      {
        headers: {
          "Cache-Control": "s-maxage=120, stale-while-revalidate=300",
        },
      }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno no ranking." },
      { status: 500 }
    );
  }
}
