/**
 * Rate limit em memória por IP.
 * Limitação: em serverless multi-instância o contador não é compartilhado;
 * ainda reduz força-bruta no login sem OTP/SMS (decisão consciente do projeto).
 */

type Entrada = { count: number; resetAt: number };

const store = new Map<string, Entrada>();

const JANELA_MS = 15 * 60 * 1000;
const MAX = 10;

export function checarRateLimit(ip: string): {
  ok: boolean;
  restante: number;
} {
  const agora = Date.now();
  const atual = store.get(ip);

  if (!atual || agora > atual.resetAt) {
    store.set(ip, { count: 1, resetAt: agora + JANELA_MS });
    return { ok: true, restante: MAX - 1 };
  }

  if (atual.count >= MAX) {
    return { ok: false, restante: 0 };
  }

  atual.count += 1;
  return { ok: true, restante: MAX - atual.count };
}
