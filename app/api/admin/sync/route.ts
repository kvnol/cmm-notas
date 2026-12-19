import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { logAcao, resolverAtor } from "@/lib/acao-log";
import { nivelAcesso, podeSync } from "@/lib/admin-auth";
import { sincronizarPlanilha } from "@/lib/sync";

export const dynamic = "force-dynamic";
// Pro: até 300s. Hobby: a plataforma limita sozinha (ex.: 60s).
export const maxDuration = 300;

/** Planilha do podcast parou de ser atualizada — sync desligado por ora. */
const SYNC_PLANILHA_HABILITADA = false;

export async function POST(req: Request) {
  try {
    if (!SYNC_PLANILHA_HABILITADA) {
      return NextResponse.json(
        {
          erro:
            "Sincronização com a planilha está desativada. Cadastre e edite álbuns pelo admin.",
        },
        { status: 503 }
      );
    }

    let body: { senha?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const nivel = await nivelAcesso(req, body.senha);
    if (!podeSync(nivel)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const forcar = searchParams.get("forcar") === "1";

    const resultado = await sincronizarPlanilha({
      origem: "manual",
      forcar,
    });

    revalidatePath("/");
    revalidatePath("/admin");
    invalidarRanking();

    const ator = await resolverAtor(req, body.senha);
    logAcao({
      categoria: "admin",
      acao: "admin.sync",
      resultado: "sucesso",
      detalhe: forcar ? "Sincronização forçada" : "Sincronização manual",
      ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
      meta: {
        novos: resultado.novos,
        atualizados: resultado.atualizados,
        erros: resultado.erros,
      },
    });

    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Erro na sincronização.";
    const ator = await resolverAtor(req).catch(() => ({
      tipo: "anon" as const,
    }));
    logAcao({
      categoria: "admin",
      acao: "admin.sync",
      resultado: "erro",
      detalhe: "Falha na sincronização",
      ator: {
        tipo: ator.tipo,
        id: "id" in ator ? ator.id : undefined,
        nome: "nome" in ator ? ator.nome : undefined,
      },
      erro: { resumo: msg, detalhe: e },
    });
    return NextResponse.json({ erro: msg }, { status: 500 });
  }
}
