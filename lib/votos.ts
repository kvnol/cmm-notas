/** Garante 1 voto por padrinho/álbum via upsert na unique (album_id, padrinho_id). */
export const VOTO_ON_CONFLICT = "album_id,padrinho_id";

export function montarUpsertVoto(input: {
  albumId: string;
  padrinhoId: string;
  nota: number;
}) {
  return {
    row: {
      album_id: input.albumId,
      padrinho_id: input.padrinhoId,
      nota: input.nota,
      atualizado_em: new Date().toISOString(),
    },
    onConflict: VOTO_ON_CONFLICT,
  };
}

/** Nota pessoal válida (0–10). Evita badge “Sua nota” com lixo/cache. */
export function notaPessoalValida(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10;
}

/** Respostas com `meu_voto` nunca podem ir para CDN/SW compartilhado. */
export const CACHE_CONTROL_PERSONALIZADO = "private, no-store";

export function mapaNotasPessoais(
  votos: { album_id: string; nota: unknown }[]
): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const v of votos) {
    const nota = Number(v.nota);
    if (!notaPessoalValida(nota)) continue;
    mapa.set(v.album_id, nota);
  }
  return mapa;
}

/** Anexa só notas do padrinho atual; sem sessão zera `meu_voto`. */
export function anexarMeusVotos<T extends { id: string }>(
  albuns: T[],
  mapa: Map<string, number> | null
): (T & { meu_voto: number | null })[] {
  return albuns.map((a) => ({
    ...a,
    meu_voto: mapa?.has(a.id) ? mapa.get(a.id)! : null,
  }));
}
