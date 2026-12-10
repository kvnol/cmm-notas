const SUFIXO = "Padrinhos CMM";

/** Título absoluto da aba (evita template + race do App Router). */
export function pageTitle(parte?: string | null): string {
  const t = parte?.trim();
  if (!t) return SUFIXO;
  return `${t} · ${SUFIXO}`;
}
