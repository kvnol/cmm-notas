import { NextResponse } from "next/server";
import { verificarAdmin, verificarCron } from "@/lib/auth";
import { checarSchemaSaude } from "@/lib/health-schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!verificarCron(req) && !verificarAdmin(req)) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const resultado = await checarSchemaSaude();
  return NextResponse.json(resultado, {
    status: resultado.ok ? 200 : 503,
    headers: { "Cache-Control": "private, no-store" },
  });
}
