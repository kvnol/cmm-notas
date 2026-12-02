/** Remove acentos e normaliza para comparação/slug. */
export function semAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Gera slug a partir de banda + álbum (minúsculo, sem acentos). */
export function gerarSlug(banda: string, album: string): string {
  const base = `${banda} ${album}`
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return base || "album";
}

/** Em caso de colisão, acrescenta -ep{N}. */
export function slugComEpisodio(slug: string, episodio: number | null): string {
  if (episodio == null || Number.isNaN(episodio)) return slug;
  return `${slug}-ep${episodio}`;
}
