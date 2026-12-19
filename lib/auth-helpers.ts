import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { criarToken, setSessionCookie } from "@/lib/auth";
import { reativarContaSeExclusaoPendente } from "@/lib/excluir-conta";
import { invalidarRanking } from "@/lib/ranking-cache";
import { getSupabase } from "@/lib/supabase";

export async function criarSessaoResposta(
  padrinho: { id: string; nome: string; telefone: string },
  extra: Record<string, unknown> = {}
) {
  const { reativada } = await reativarContaSeExclusaoPendente(padrinho.id);
  if (reativada) invalidarRanking();

  const jti = randomUUID();
  const token = await criarToken({
    sub: padrinho.id,
    nome: padrinho.nome,
    telefone: padrinho.telefone,
    jti,
  });

  const supabase = getSupabase();
  const agora = new Date().toISOString();
  const upd = await supabase
    .from("padrinhos")
    .update({ ultimo_acesso_em: agora, sessao_jti: jti })
    .eq("id", padrinho.id);
  if (upd.error && /sessao_jti/i.test(upd.error.message ?? "")) {
    await supabase
      .from("padrinhos")
      .update({ ultimo_acesso_em: agora })
      .eq("id", padrinho.id);
  } else if (upd.error) {
    console.error(upd.error);
  }

  logAcao({
    categoria: "auth",
    acao: "auth.login",
    resultado: "sucesso",
    detalhe: reativada ? "Login com reativação de conta" : "Login realizado",
    ator: { tipo: "padrinho", id: padrinho.id, nome: padrinho.nome },
    meta: { conta_reativada: !!reativada },
  });

  const res = NextResponse.json({
    ok: true,
    padrinho: { id: padrinho.id, nome: padrinho.nome },
    conta_reativada: reativada || undefined,
    ...extra,
  });
  setSessionCookie(res, token);
  return res;
}

export function ipFrom(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}
