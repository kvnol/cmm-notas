import { NextResponse } from "next/server";
import { carregarBatalhaPorSlug, listarVotantes } from "@/lib/batalhas-service";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

export async function GET(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const itemId = new URL(req.url).searchParams.get("item_id");
    if (!itemId) {
      return NextResponse.json(
        { erro: "Informe item_id." },
        { status: 400 }
      );
    }

    const batalha = await carregarBatalhaPorSlug(params.slug);
    if (!batalha) {
      return NextResponse.json(
        { erro: "Batalha não encontrada." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    const { data: confronto } = await supabase
      .from("batalha_confrontos")
      .select(
        "id, batalha_id, rodada, vencedor_id, item_a_id, item_b_id, item_c_id"
      )
      .eq("id", params.id)
      .eq("batalha_id", batalha.id)
      .maybeSingle();

    if (!confronto) {
      return NextResponse.json(
        { erro: "Confronto não encontrado." },
        { status: 404 }
      );
    }

    const c = confronto as {
      rodada: number;
      vencedor_id: string | null;
      item_a_id: string;
      item_b_id: string;
      item_c_id?: string | null;
    };
    const faseAberta =
      batalha.status === "ativa" &&
      c.rodada === batalha.rodada_atual &&
      !c.vencedor_id;
    if (faseAberta) {
      return NextResponse.json(
        {
          erro:
            "Os votos desta fase ficam ocultos até o encerramento, para manter o suspense.",
        },
        { status: 403 }
      );
    }

    const validos = [c.item_a_id, c.item_b_id, c.item_c_id].filter(Boolean);
    if (!validos.includes(itemId)) {
      return NextResponse.json({ erro: "Item inválido." }, { status: 400 });
    }

    const votantes = await listarVotantes(params.id, itemId);
    return NextResponse.json({
      votantes,
      nomes: votantes.map((v) => v.nome),
      total: votantes.length,
      confronto_id: params.id,
      item_id: itemId,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
