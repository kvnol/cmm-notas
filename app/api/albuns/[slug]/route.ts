import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import type { AlbumDetalhe, VotoPublico } from "@/lib/types";
import {
  CACHE_CONTROL_PERSONALIZADO,
  notaPessoalValida,
} from "@/lib/votos";

export const dynamic = "force-dynamic";

function distribuicao(notas: number[]): { faixa: string; qtd: number }[] {
  const buckets = Array.from({ length: 11 }, (_, i) => ({
    faixa: String(i),
    qtd: 0,
  }));
  for (const n of notas) {
    const idx = Math.min(10, Math.max(0, Math.round(n)));
    buckets[idx].qtd += 1;
  }
  return buckets;
}

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const supabase = getSupabase();
    const { data: album, error } = await supabase
      .from("albuns_com_stats")
      .select("*")
      .eq("slug", params.slug)
      .maybeSingle();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao buscar álbum." },
        { status: 500 }
      );
    }

    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const { data: votosRaw } = await supabase
      .from("votos")
      .select("nota, atualizado_em, padrinho_id, padrinhos(id, nome)")
      .eq("album_id", album.id)
      .order("atualizado_em", { ascending: false });

    const votos: VotoPublico[] = (votosRaw ?? []).map((v) => {
      const p = v.padrinhos as unknown as { id?: string; nome: string } | null;
      return {
        nota: Number(v.nota),
        padrinho_id: p?.id ?? v.padrinho_id ?? null,
        padrinho_nome: p?.nome ?? "Padrinho",
        atualizado_em: v.atualizado_em,
      };
    });

    const session = await getSession();
    let meu_voto: number | null = null;
    if (session) {
      const { data: meu } = await supabase
        .from("votos")
        .select("nota")
        .eq("album_id", album.id)
        .eq("padrinho_id", session.sub)
        .maybeSingle();
      const nota = meu != null ? Number(meu.nota) : NaN;
      if (notaPessoalValida(nota)) meu_voto = nota;
    }

    const detalhe: AlbumDetalhe = {
      ...(album as AlbumDetalhe),
      meu_voto,
      votos,
      distribuicao: distribuicao(votos.map((v) => v.nota)),
    };

    return NextResponse.json(detalhe, {
      headers: {
        "Cache-Control": CACHE_CONTROL_PERSONALIZADO,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao buscar álbum." },
      { status: 500 }
    );
  }
}
