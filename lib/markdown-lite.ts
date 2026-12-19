/**
 * Formatação simples: **negrito**, *itálico*, [texto](https://url)
 * Também detecta URLs soltas (http/https/www) e encurta rótulos longos.
 * Escape HTML e só libera tags geradas por nós.
 */

const MAX_ROTULO_LINK = 48;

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

/** Encurta o texto visível do link sem alterar o href. */
export function encurtarRotuloLink(
  rotulo: string,
  max = MAX_ROTULO_LINK
): string {
  if (rotulo.length <= max) return rotulo;
  return `${rotulo.slice(0, Math.max(1, max - 1))}…`;
}

/** `rotulo` já está HTML-escapado (o texto inteiro foi escapado antes). */
function linkHtml(href: string, rotulo: string): string {
  const visivel = encurtarRotuloLink(rotulo);
  const title =
    visivel !== rotulo
      ? ` title="${rotulo.replace(/"/g, "&quot;")}"`
      : "";
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow" class="break-all text-cmm-red underline hover:text-cmm-red-hover"${title}>${visivel}</a>`;
}

/** Remove pontuação final comum que costuma acompanhar a URL no texto. */
function separarPontuacaoFinal(raw: string): { url: string; sufixo: string } {
  let url = raw;
  let sufixo = "";
  while (/[.,;:!?]$/.test(url)) {
    sufixo = url.slice(-1) + sufixo;
    url = url.slice(0, -1);
  }
  // ")" só sai se os parênteses ficarem desbalanceados
  while (url.endsWith(")")) {
    const abertos = (url.match(/\(/g) ?? []).length;
    const fechados = (url.match(/\)/g) ?? []).length;
    if (fechados <= abertos) break;
    sufixo = ")" + sufixo;
    url = url.slice(0, -1);
  }
  return { url, sufixo };
}

function linkDeTextoBruto(raw: string): { html: string; sufixo: string } | null {
  const { url: semPontuacao, sufixo } = separarPontuacaoFinal(raw);
  if (!semPontuacao) return null;

  let candidato = semPontuacao;
  if (/^www\./i.test(candidato)) {
    candidato = `https://${candidato}`;
  }

  // Depois do escapeHtml, & vira &amp; — desfaz só para validar a URL
  const seguro = sanitizeUrl(candidato.replace(/&amp;/g, "&"));
  if (!seguro) return null;

  return { html: linkHtml(seguro, semPontuacao), sufixo };
}

/** Converte markdown-lite em HTML seguro (só b/i/a + quebras). */
export function markdownLiteParaHtml(texto: string): string {
  let s = escapeHtml(texto);

  // links [texto](url) — antes de negrito/itálico e autolink
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    const safe = sanitizeUrl(url.replace(/&amp;/g, "&"));
    if (!safe) return label;
    return linkHtml(safe, label);
  });

  // URLs soltas (http/https/www), sem reprocessar o que já está em <a>
  s = s.replace(
    /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi,
    (match, _g1, offset: number, full: string) => {
      // Já está dentro de um atributo href="..." gerado acima
      const antes = full.slice(Math.max(0, offset - 10), offset);
      if (/href=["']?$/i.test(antes) || /="$/.test(antes)) {
        return match;
      }
      // Já está dentro do conteúdo de uma âncora
      const trechoAnterior = full.slice(0, offset);
      const ultimaAbre = trechoAnterior.lastIndexOf("<a ");
      const ultimaFecha = trechoAnterior.lastIndexOf("</a>");
      if (ultimaAbre > ultimaFecha) return match;

      const convertido = linkDeTextoBruto(match);
      if (!convertido) return match;
      return convertido.html + convertido.sufixo;
    }
  );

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
