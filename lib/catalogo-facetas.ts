export type FacetasCatalogo = {
  bandas: string[];
  generos: string[];
  anos: number[];
};

export type FiltroTituloCatalogo = {
  busca?: string;
  banda?: string;
  genero?: string;
  ano?: string;
};

export const FACETAS_VAZIAS: FacetasCatalogo = {
  bandas: [],
  generos: [],
  anos: [],
};

export type LinhaFacetaCatalogo = {
  banda?: string | null;
  ano?: number | null;
  genero?: string | null;
  generos?: string[] | null;
};

export function montarFacetasCatalogo(
  linhas: LinhaFacetaCatalogo[]
): FacetasCatalogo {
  const bandas = new Set<string>();
  const generos = new Set<string>();
  const anos = new Set<number>();

  for (const linha of linhas) {
    const banda = linha.banda?.trim();
    if (banda) bandas.add(banda);

    if (Array.isArray(linha.generos)) {
      for (const g of linha.generos) {
        const t = typeof g === "string" ? g.trim() : "";
        if (t) generos.add(t);
      }
    }
    const legado = linha.genero?.trim();
    if (legado) generos.add(legado);

    if (linha.ano != null && Number.isFinite(Number(linha.ano))) {
      anos.add(Number(linha.ano));
    }
  }

  return {
    bandas: [...bandas].sort((a, b) => a.localeCompare(b, "pt-BR")),
    generos: [...generos].sort((a, b) => a.localeCompare(b, "pt-BR")),
    anos: [...anos].sort((a, b) => b - a),
  };
}

export function tituloCatalogo(filtro: FiltroTituloCatalogo): string {
  const partes: string[] = [];
  const banda = filtro.banda?.trim();
  const genero = filtro.genero?.trim();
  const ano = filtro.ano?.trim();
  const busca = filtro.busca?.trim();
  if (banda) partes.push(banda);
  if (genero) partes.push(genero);
  if (ano) partes.push(ano);

  if (partes.length === 0) {
    return busca ? `Catálogo · “${busca}”` : "Catálogo";
  }

  const base = `Catálogo de ${partes.join(" · ")}`;
  return busca ? `${base} · “${busca}”` : base;
}

export function opcoesComAtual(lista: string[], atual: string): string[] {
  const v = atual.trim();
  if (!v || lista.includes(v)) return lista;
  return [v, ...lista];
}
