import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { verificarCron } from "@/lib/auth";
import { sincronizarPlanilha } from "@/lib/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  try {
    if (!verificarCron(req)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const forcar = searchParams.get("forcar") === "1";

    const resultado = await sincronizarPlanilha({
      origem: "cron",
      forcar,
    });

    revalidatePath("/");
    invalidarRanking();

    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        erro:
          e instanceof Error
            ? e.message
            : "Erro no cron de sincronização.",
      },
      { status: 500 }
    );
  }
}
