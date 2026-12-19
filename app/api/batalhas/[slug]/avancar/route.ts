import { NextResponse } from "next/server";
import { nivelAcesso, podeAvancarBatalhas } from "@/lib/admin-auth";
import { getSession } from "@/lib/auth";
import { nomeRodada } from "@/lib/batalhas";
import {
  adiantarRodada,
  carregarBatalhaPorSlug,
  montarDetalhe,
} from "@/lib/batalhas-service";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(req: Request, props: Ctx) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    let senha: string | undefined;
    try {
      const body = await req.json();
      senha = typeof body?.senha === "string" ? body.senha : undefined;
    } catch {
      /* sem body */
    }

    const session = await getSession();
    const nivel = await nivelAcesso(req, senha);
    const podeStaff = podeAvancarBatalhas(nivel);
    if (!session && !podeStaff) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const batalha = await carregarBatalhaPorSlug(params.slug);
    if (!batalha) {
      return NextResponse.json(
        { erro: "Batalha não encontrada." },
        { status: 404 }
      );
    }

    if (!podeStaff && session?.sub !== batalha.criador_id) {
      return NextResponse.json(
        { erro: "Só o criador, admin ou editor podem adiantar a rodada." },
        { status: 403 }
      );
    }

    const atualizada = await adiantarRodada(batalha);
    const detalhe = await montarDetalhe(atualizada, session?.sub);

    return NextResponse.json({
      ok: true,
      ...detalhe,
      rodada_nome: nomeRodada(atualizada.rodada_atual),
      sou_criador: session?.sub === atualizada.criador_id,
      autenticado: Boolean(session),
      mensagem:
        atualizada.status === "encerrada"
          ? "Batalha encerrada."
          : `${nomeRodada(atualizada.rodada_atual)} aberta.`,
    });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Erro ao adiantar rodada.";
    const status =
      msg.includes("encerrou") || msg.includes("prazo") || msg.includes("próxima")
        ? 400
        : 500;
    return NextResponse.json({ erro: msg }, { status });
  }
}
