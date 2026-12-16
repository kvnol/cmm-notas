import { describe, expect, it } from "vitest";
import {
  anexarMeusVotos,
  mapaNotasPessoais,
  montarUpsertVoto,
  notaPessoalValida,
  VOTO_ON_CONFLICT,
} from "@/lib/votos";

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

describe("meu_voto no card", () => {
  it("só aceita nota finita entre 0 e 10", () => {
    expect(notaPessoalValida(8.5)).toBe(true);
    expect(notaPessoalValida(0)).toBe(true);
    expect(notaPessoalValida(10)).toBe(true);
    expect(notaPessoalValida(null)).toBe(false);
    expect(notaPessoalValida(undefined)).toBe(false);
    expect(notaPessoalValida(NaN)).toBe(false);
    expect(notaPessoalValida(11)).toBe(false);
    expect(notaPessoalValida(-1)).toBe(false);
    expect(notaPessoalValida("8")).toBe(false);
  });

  it("anexa só álbuns presentes no mapa do padrinho", () => {
    const mapa = mapaNotasPessoais([
      { album_id: "a1", nota: 9 },
      { album_id: "lixo", nota: "x" },
    ]);
    expect(mapa.get("a1")).toBe(9);
    expect(mapa.has("lixo")).toBe(false);

    const comSessao = anexarMeusVotos(
      [{ id: "a1" }, { id: "a2" }],
      mapa
    );
    expect(comSessao[0]?.meu_voto).toBe(9);
    expect(comSessao[1]?.meu_voto).toBeNull();

    const semSessao = anexarMeusVotos([{ id: "a1" }], null);
    expect(semSessao[0]?.meu_voto).toBeNull();
  });
});
