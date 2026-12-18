/** Sem heartbeat neste intervalo → offline. */
export const PRESENCA_ONLINE_MS = 3 * 60 * 1000;

export function cortePresencaIso(agora = Date.now()): string {
  return new Date(agora - PRESENCA_ONLINE_MS).toISOString();
}
