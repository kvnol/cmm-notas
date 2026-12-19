import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  carregarBatalhaPorSlug,
  montarDetalhe,
  registrarVoto,
} from "@/lib/batalhas-service";
import { supabaseConfigured } from "@/lib/supabase";
import {
  notificarSeguidores,
  textoSeguindoBatalhaVoto,
} from "@/lib/seguir";
import { batalhaVotoSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string; id: string }> };

export async function PUT(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para votar." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = batalhaVotoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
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

    await registrarVoto({
      batalha,
      confrontoId: params.id,
      itemId: parsed.data.item_id,
      padrinhoId: session.sub,
    });

    const atualizada =
      (await carregarBatalhaPorSlug(params.slug)) ?? batalha;
    const detalhe = await montarDetalhe(atualizada, session.sub);
    const confronto = detalhe.confrontos.find((c) => c.id === params.id);
    const escolhido =
      confronto?.item_a.id === parsed.data.item_id
        ? confronto.item_a
        : confronto?.item_b.id === parsed.data.item_id
          ? confronto.item_b
          : confronto?.item_c?.id === parsed.data.item_id
            ? confronto.item_c
            : null;
    if (escolhido) {
      await notificarSeguidores({
        seguidoId: session.sub,
        atorNome: session.nome,
        acao: "batalha_voto",
        texto: textoSeguindoBatalhaVoto(
          session.nome,
          escolhido.titulo,
          batalha.titulo
        ),
        href: `/batalhas/${params.slug}`,
        recursoId: `bvoto:${params.id}`,
      });
    }

    return NextResponse.json({ ok: true, confronto });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Erro ao votar.";
    const status =
      msg.includes("encerrou") ||
      msg.includes("rodada") ||
      msg.includes("inválido") ||
      msg.includes("decidido")
        ? 400
        : 500;
    return NextResponse.json({ erro: msg }, { status });
  }
}
