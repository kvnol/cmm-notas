export type AlbumSorteavel = {
  id: string;
  slug: string;
};

/**
 * Escolhe um álbum ainda sem nota do padrinho.
 * Se `excetoSlug` for o único restante, ele pode ser sorteado de novo.
 */
export function escolherAlbumAleatorio<T extends AlbumSorteavel>(
  albuns: T[],
  avaliados: ReadonlySet<string>,
  opts?: { excetoSlug?: string | null; random?: () => number }
): T | null {
  const pendentes = albuns.filter((album) => !avaliados.has(album.id));
  if (!pendentes.length) return null;

  const exceto = opts?.excetoSlug?.trim() ?? "";
  const outros = exceto
    ? pendentes.filter((album) => album.slug !== exceto)
    : pendentes;
  const pool = outros.length ? outros : pendentes;
  const random = opts?.random ?? Math.random;
  const indice = Math.min(
    pool.length - 1,
    Math.max(0, Math.floor(random() * pool.length))
  );
  return pool[indice] ?? null;
}
