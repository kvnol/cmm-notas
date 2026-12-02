import { NextResponse } from "next/server";
import { criarToken, setSessionCookie, type SessionPayload } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export async function criarSessaoResposta(
  padrinho: { id: string; nome: string; telefone: string },
  extra: Record<string, unknown> = {}
) {
  const payload: SessionPayload = {
    sub: padrinho.id,
    nome: padrinho.nome,
    telefone: padrinho.telefone,
  };
  const token = await criarToken(payload);

  await getSupabase()
    .from("padrinhos")
    .update({ ultimo_acesso_em: new Date().toISOString() })
    .eq("id", padrinho.id);

  const res = NextResponse.json({
    ok: true,
    padrinho: { id: padrinho.id, nome: padrinho.nome },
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
