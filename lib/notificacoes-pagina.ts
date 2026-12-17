/** Paginação de notificações: 1 página = 1 dia civil em America/Sao_Paulo. */

export const TZ_NOTIFICACOES = "America/Sao_Paulo";

/** YYYY-MM-DD no fuso de São Paulo. */
export function ymdEmSaoPaulo(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ_NOTIFICACOES,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Início (inclusive) e fim (exclusive) do dia YMD em America/Sao_Paulo.
 * Brasil sem horário de verão → offset fixo −03:00.
 */
export function limitesDiaSaoPaulo(ymd: string): {
  inicio: Date;
  fim: Date;
} {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    throw new Error(`dia inválido: ${ymd}`);
  }
  const inicio = new Date(`${ymd}T00:00:00.000-03:00`);
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const ymdFim = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
  const fim = new Date(`${ymdFim}T00:00:00.000-03:00`);
  return { inicio, fim };
}

/** Rótulo curto: "Hoje", "Ontem" ou data pt-BR. */
export function rotuloDiaNotificacao(ymd: string, agora = new Date()): string {
  const hoje = ymdEmSaoPaulo(agora);
  if (ymd === hoje) return "Hoje";
  const { inicio: inicioHoje } = limitesDiaSaoPaulo(hoje);
  const ontem = ymdEmSaoPaulo(new Date(inicioHoje.getTime() - 1));
  if (ymd === ontem) return "Ontem";
  const { inicio } = limitesDiaSaoPaulo(ymd);
  return inicio.toLocaleDateString("pt-BR", {
    timeZone: TZ_NOTIFICACOES,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
