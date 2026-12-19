/** Lados comuns no CDN da Deezer / iTunes. */
export type CapaLado = 56 | 120 | 250 | 500 | 1000;

const DEEZER_HOSTS = new Set([
  "cdn-images.dzcdn.net",
  "e-cdns-images.dzcdn.net",
]);

/**
 * Reescreve URL de capa para um lado menor (cards ~319px → 500 basta com retina).
 * Mantém 1000x1000 no banco; só ajusta na hora de servir.
 */
export function capaUrlOtimizada(
  url: string | null | undefined,
  lado: CapaLado = 500
): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (DEEZER_HOSTS.has(u.hostname)) {
      u.pathname = u.pathname.replace(
        /\/(\d+)x(\d+)(-[^/?#]*)?(\.(?:jpe?g|png|webp))$/i,
        `/${lado}x${lado}$3$4`
      );
      return u.toString();
    }
    if (u.hostname.endsWith("mzstatic.com")) {
      // …/1000x1000bb.jpg → …/500x500bb.jpg
      u.pathname = u.pathname.replace(
        /\/(\d+)x(\d+)([a-z]*)(\.(?:jpe?g|png|webp))$/i,
        `/${lado}x${lado}$3$4`
      );
      return u.toString();
    }
  } catch {
    return url;
  }
  return url;
}

/** Hosts que o `next/image` consegue otimizar (WebP/AVIF). */
export function capaPodeOtimizar(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return (
      DEEZER_HOSTS.has(host) ||
      host.endsWith("mzstatic.com")
    );
  } catch {
    return false;
  }
}

export function capaLadoParaVariant(
  variant: "thumb" | "card" | "hero"
): CapaLado {
  switch (variant) {
    case "thumb":
      return 250;
    case "hero":
      return 500;
    default:
      return 500;
  }
}
