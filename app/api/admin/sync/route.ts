import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { verificarAdmin } from "@/lib/auth";
import { sincronizarPlanilha } from "@/lib/sync";

export const dynamic = "force-dynamic";
// Pro: até 300s. Hobby: a plataforma limita sozinha (ex.: 60s).
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    let body: { senha?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const senhaOk =
      !!body.senha &&
      !!process.env.ADMIN_SECRET &&
      body.senha === process.env.ADMIN_SECRET;

    if (!verificarAdmin(req) && !senhaOk) {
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

    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      {
        erro:
          e instanceof Error
            ? e.message
            : "Erro ao sincronizar a planilha.",
      },
      { status: 500 }
    );
  }
}
