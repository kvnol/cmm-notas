import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export async function POST() {
  const session = await getSession();
  if (session) {
    if (supabaseConfigured()) {
      const { error } = await getSupabase()
        .from("padrinhos")
        .update({ sessao_jti: `revogado:${randomUUID()}` })
        .eq("id", session.sub);
      if (error && !/sessao_jti/i.test(error.message ?? "")) {
        console.error(error);
      }
    }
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
