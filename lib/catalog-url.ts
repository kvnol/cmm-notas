/** Monta URL da home com filtros do catálogo (usada pelo ranking). */
export function catalogHref(opts: {
  busca?: string;
  banda?: string;
  genero?: string;
  ano?: string | number;
}): string {
  const p = new URLSearchParams();
  if (opts.busca?.trim()) p.set("busca", opts.busca.trim());
  if (opts.banda?.trim()) p.set("banda", opts.banda.trim());
  if (opts.genero?.trim()) p.set("genero", opts.genero.trim());
  if (opts.ano != null && String(opts.ano).trim() !== "") {
    p.set("ano", String(opts.ano).trim());
  }
  const q = p.toString();
  return q ? `/?${q}` : "/";
}
