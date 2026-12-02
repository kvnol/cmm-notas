/**
 * Formatação simples: **negrito**, *itálico*, [texto](https://url)
 * Escape HTML e só libera tags geradas por nós.
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeUrl(raw: string): string | null {
  const u = raw.trim();
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Converte markdown-lite em HTML seguro (só b/i/a + quebras). */
export function markdownLiteParaHtml(texto: string): string {
  let s = escapeHtml(texto);

  // links [texto](url) — antes de negrito/itálico
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    const safe = sanitizeUrl(url.replace(/&amp;/g, "&"));
    if (!safe) return label;
    return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer" class="text-cmm-red underline hover:text-cmm-red-hover">${label}</a>`;
  });

  // **negrito**
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  // *itálico* (sem confundir com **)
  s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  // quebras de linha
  s = s.replace(/\n/g, "<br />");

  return s;
}

/** Score de relevância: saldo de likes + peso por respostas. */
export function scoreRelevancia(likes: number, dislikes: number, respostas: number): number {
  return likes - dislikes + respostas * 2;
}
