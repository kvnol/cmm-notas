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
