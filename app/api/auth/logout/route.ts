import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { clearSessionCookie, getSession } from "@/lib/auth";

export async function POST() {
  const session = await getSession();
  if (session) {
    logAcao({
      categoria: "auth",
      acao: "auth.logout",
      resultado: "sucesso",
      detalhe: "Logout",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
