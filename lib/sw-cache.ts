/** Pede ao SW para apagar caches de páginas/API após login ou logout. */
export async function limparCachePessoal(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.ready;
    reg?.active?.postMessage({ type: "cmm-clear-personal-cache" });
  } catch {
    /* ignore */
  }
  try {
    if (typeof caches === "undefined") return;
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.includes("cmm-pages") || k.includes("cmm-api"))
        .map((k) => caches.delete(k))
    );
  } catch {
    /* ignore */
  }
}
