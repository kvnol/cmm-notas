/**
 * Rate limit de login: Postgres (compartilhado entre instâncias) + fallback
 * em memória se a tabela/coluna ainda não existir.
 * Chaves: IP e telefone (força bruta contra uma conta específica).
 */

import { getSupabase, supabaseConfigured } from "@/lib/supabase";

type Entrada = { count: number; resetAt: number };

const store = new Map<string, Entrada>();

const JANELA_MS = 15 * 60 * 1000;
const MAX = 10;

function checarMemoria(chave: string): { ok: boolean; restante: number } {
  const agora = Date.now();
  const atual = store.get(chave);

  if (!atual || agora > atual.resetAt) {
    store.set(chave, { count: 1, resetAt: agora + JANELA_MS });
    return { ok: true, restante: MAX - 1 };
  }

  if (atual.count >= MAX) {
    return { ok: false, restante: 0 };
  }

  atual.count += 1;
  return { ok: true, restante: MAX - atual.count };
}

async function checarDb(
  chave: string
): Promise<{ ok: boolean; restante: number } | null> {
  if (!supabaseConfigured()) return null;
  const supabase = getSupabase();
  const agora = new Date();
  const { data, error } = await supabase
    .from("login_rate_limit")
    .select("chave, tentativas, janela_inicio")
    .eq("chave", chave)
    .maybeSingle();

  if (error) {
    if (/chave|login_rate_limit|column/i.test(error.message ?? "")) {
      return null;
    }
    console.error("[rate-limit]", error);
    return null;
  }

  if (!data) {
    const ins = await supabase.from("login_rate_limit").upsert(
      {
        chave,
        ip: chave.startsWith("ip:") ? chave.slice(3) : null,
        tentativas: 1,
        janela_inicio: agora.toISOString(),
      },
      { onConflict: "chave" }
    );
    if (ins.error) {
      console.error("[rate-limit] insert", ins.error);
      return null;
    }
    return { ok: true, restante: MAX - 1 };
  }

  const inicio = new Date(data.janela_inicio as string).getTime();
  if (!Number.isFinite(inicio) || agora.getTime() - inicio > JANELA_MS) {
    await supabase
      .from("login_rate_limit")
      .update({ tentativas: 1, janela_inicio: agora.toISOString() })
      .eq("chave", chave);
    return { ok: true, restante: MAX - 1 };
  }

  const tentativas = Number(data.tentativas) || 0;
  if (tentativas >= MAX) {
    return { ok: false, restante: 0 };
  }

  await supabase
    .from("login_rate_limit")
    .update({ tentativas: tentativas + 1 })
    .eq("chave", chave);
  return { ok: true, restante: MAX - tentativas - 1 };
}

async function checarChave(
  chave: string
): Promise<{ ok: boolean; restante: number }> {
  const db = await checarDb(chave);
  if (db) return db;
  return checarMemoria(chave);
}

export async function checarRateLimit(
  ip: string,
  telefone?: string | null
): Promise<{ ok: boolean; restante: number }> {
  const ipRl = await checarChave(`ip:${ip || "unknown"}`);
  if (!ipRl.ok) return ipRl;
  const tel = telefone?.replace(/\D/g, "") ?? "";
  if (tel.length >= 8) {
    const telRl = await checarChave(`tel:${tel}`);
    if (!telRl.ok) return telRl;
  }
  return ipRl;
}
