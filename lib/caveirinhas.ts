/** Unidade de nota do CMM — “de 0 a 10 caveirinhas”. */
export const CAVEIRINHA = "💀";

export function formatarCaveirinhas(n: number, casas = 1): string {
  return `${Number(n).toFixed(casas)} caveirinhas`;
}
