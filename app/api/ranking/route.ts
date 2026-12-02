import { NextResponse } from "next/server";
import type { AlbumRanking } from "@/lib/ranking";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 120;

async function carregarAlbuns(): Promise<AlbumRanking[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("albuns_com_stats")
    .select(
      "id, slug, banda, album, episodio, capa_url, nota_podcast, media_padrinhos, qtd_votos, ano, genero"
    )
    .eq("ativo", true);

  if (!error) {
    return (data ?? []).map((a) => ({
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
      genero: a.genero ?? null,
    }));
  }

  // View pode não ter ano/genero até refresh — fallback na tabela
  console.error(error);
  const { data: albuns, error: err2 } = await supabase
    .from("albuns")
    .select(
      "id, slug, banda, album, episodio, capa_url, nota_podcast, ano, genero"
    )
    .eq("ativo", true);
  if (err2) throw err2;

  const comStats: AlbumRanking[] = (albuns ?? []).map((a) => ({
    ...a,
    nota_podcast: Number(a.nota_podcast),
    media_padrinhos: null,
    qtd_votos: 0,
    ano: a.ano ?? null,
    genero: a.genero ?? null,
  }));

  const { data: votos } = await supabase.from("votos").select("album_id, nota");
  const byAlbum = new Map<string, number[]>();
  for (const v of votos ?? []) {
    const arr = byAlbum.get(v.album_id) ?? [];
    arr.push(Number(v.nota));
    byAlbum.set(v.album_id, arr);
  }
  for (const a of comStats) {
    const notas = byAlbum.get(a.id) ?? [];
    a.qtd_votos = notas.length;
    a.media_padrinhos = notas.length
      ? Math.round((notas.reduce((s, n) => s + n, 0) / notas.length) * 10) / 10
      : null;
  }

  return comStats;
}

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({
        albuns: [],
        aviso: "Supabase não configurado.",
      });
    }

    const albuns = await carregarAlbuns();
    return NextResponse.json(
      { albuns },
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
