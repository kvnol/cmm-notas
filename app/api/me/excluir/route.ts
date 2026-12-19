import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { solicitarExclusaoConta } from "@/lib/excluir-conta";
import { invalidarRanking } from "@/lib/ranking-cache";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Não autenticado." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      confirmacao?: unknown;
    };
    const confirmacao =
      typeof body.confirmacao === "string" ? body.confirmacao.trim() : "";

    if (confirmacao.toLowerCase() !== "excluir") {
      return NextResponse.json(
        { erro: 'Digite EXCLUIR para confirmar.' },
        { status: 400 }
      );
    }

    const r = await solicitarExclusaoConta(session.sub);
    if (r.ok) invalidarRanking();
    if (!r.ok) {
      logAcao({
        categoria: "conta",
        acao: "conta.excluir_solicitar",
        resultado: "erro",
        detalhe: "Solicitação de exclusão de conta",
        ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
        erro: { resumo: r.erro },
      });
      return NextResponse.json({ erro: r.erro }, { status: 400 });
    }

    logAcao({
      categoria: "conta",
      acao: "conta.excluir_solicitar",
      resultado: "sucesso",
      detalhe: "Exclusão de conta solicitada (7 dias)",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
    });

    const res = NextResponse.json({
      ok: true,
      mensagem:
        "Conta desativada. Você tem 7 dias para entrar de novo e cancelar a exclusão.",
    });
    clearSessionCookie(res);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao solicitar exclusão." },
      { status: 500 }
    );
  }
}
