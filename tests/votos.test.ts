import { describe, expect, it } from "vitest";
import { montarUpsertVoto, VOTO_ON_CONFLICT } from "@/lib/votos";

describe("voto upsert (sem duplicar)", () => {
  it("usa onConflict album_id,padrinho_id", () => {
    const a = montarUpsertVoto({
      albumId: "album-1",
      padrinhoId: "pad-1",
      nota: 8.5,
    });
    const b = montarUpsertVoto({
      albumId: "album-1",
      padrinhoId: "pad-1",
      nota: 9.0,
    });

    expect(a.onConflict).toBe(VOTO_ON_CONFLICT);
    expect(a.onConflict).toBe("album_id,padrinho_id");
    expect(a.row.album_id).toBe(b.row.album_id);
    expect(a.row.padrinho_id).toBe(b.row.padrinho_id);
    expect(a.row.nota).toBe(8.5);
    expect(b.row.nota).toBe(9.0);
    // mesma chave natural → segundo voto atualiza, não cria outro registro
  });
});
