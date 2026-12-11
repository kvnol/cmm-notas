import { gerarSlug } from "./slug";

export type AlbumPlanilhaRef = {
  slug: string;
  episodio: number | null;
  banda: string;
  album: string;
  planilha_slug?: string | null;
  planilha_episodio?: number | null;
  planilha_banda?: string | null;
  planilha_album?: string | null;
};

export type LinhaPlanilhaRef = {
  slug: string;
  episodio: number | null;
  banda: string;
  album: string;
};

function chave(
  episodio: number | null | undefined,
  banda: string | null | undefined,
  album: string | null | undefined
): string {
  return `${episodio ?? ""}|${(banda ?? "").trim().toLowerCase()}|${(album ?? "")
    .trim()
    .toLowerCase()}`;
}

function coincide(linha: LinhaPlanilhaRef, album: AlbumPlanilhaRef): boolean {
  const chaveLinha = chave(linha.episodio, linha.banda, linha.album);
  if (album.planilha_slug && album.planilha_slug === linha.slug) return true;
  if (album.slug === linha.slug) return true;
  if (
    album.planilha_banda &&
    album.planilha_album &&
    chave(
      album.planilha_episodio ?? null,
      album.planilha_banda,
      album.planilha_album
    ) === chaveLinha
  ) {
    return true;
  }
  return chave(album.episodio, album.banda, album.album) === chaveLinha;
}

export function encontrarAlbumExistente<T extends AlbumPlanilhaRef>(
  linha: LinhaPlanilhaRef,
  existentes: T[]
): T | undefined {
  return existentes.find((album) => coincide(linha, album));
}

/** Diz se a linha da planilha já existe e, portanto, não deve ser inserida de novo. */
export function albumJaExiste(
  linha: LinhaPlanilhaRef,
  existentes: AlbumPlanilhaRef[]
): boolean {
  return encontrarAlbumExistente(linha, existentes) != null;
}

export function slugDisponivel(
  base: string,
  usados: Set<string>,
  episodio: number | null
): string {
  if (!usados.has(base)) return base;
  const comEpisodio =
    episodio == null ? `${base}-2` : `${base}-ep${episodio}`;
  if (!usados.has(comEpisodio)) return comEpisodio;
  let i = 2;
  let candidato = `${comEpisodio}-${i}`;
  while (usados.has(candidato)) {
    i += 1;
    candidato = `${comEpisodio}-${i}`;
  }
  return candidato;
}

export function normalizarSlugAlbum(valor: string): string {
  return gerarSlug(valor, "").replace(/^-+|-+$/g, "") || "album";
}

export function lerGeneros(valor: unknown): string[] | null {
  if (valor == null) return [];
  const partes = Array.isArray(valor)
    ? valor
    : typeof valor === "string"
      ? valor.split(",")
      : null;
  if (!partes) return null;
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const parte of partes) {
    if (typeof parte !== "string") continue;
    const nome = parte.trim().slice(0, 80);
    if (!nome) continue;
    const chaveNome = nome.toLowerCase();
    if (vistos.has(chaveNome)) continue;
    vistos.add(chaveNome);
    out.push(nome);
    if (out.length >= 10) break;
  }
  return out;
}

export function colunaEdicaoAusente(
  err: { message?: string } | null
): boolean {
  return /planilha_slug|planilha_episodio|planilha_banda|planilha_album|editado_admin/i.test(
    err?.message ?? ""
  );
}
