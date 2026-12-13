import { describe, expect, it } from "vitest";
import {
  colunaSeguindoAusente,
  parsePrefsSeguir,
  prefsSeguirPadrao,
  temAlgumaAcaoSeguir,
  textoSeguindoBatalhaComentario,
  textoSeguindoBatalhaVoto,
  textoSeguindoComentarioAlbum,
  textoSeguindoMural,
  textoSeguindoNota,
  textoSeguindoTops,
} from "@/lib/seguir";

describe("prefs de seguir", () => {
  it("aceita o padrão e recusa valor inválido", () => {
    expect(temAlgumaAcaoSeguir(prefsSeguirPadrao())).toBe(true);
    expect(parsePrefsSeguir({ notas: false, tops: true })).toMatchObject({
      notas: false,
      tops: true,
      mural: true,
    });
    expect(parsePrefsSeguir({ notas: "sim" })).toBeNull();
    expect(
      temAlgumaAcaoSeguir({
        notas: false,
        tops: false,
        comentarios_album: false,
        mural: false,
        batalha_voto: false,
        batalha_comentario: false,
      })
    ).toBe(false);
  });
});

describe("textos de seguir", () => {
  it("descreve a ação sem dados sigilosos", () => {
    expect(textoSeguindoNota("Ana", 8.5, "Slayer — Reign in Blood")).toBe(
      "Ana deu nota 8.5 em Slayer — Reign in Blood"
    );
    expect(textoSeguindoTops("Ana")).toBe("Ana atualizou o Top 5");
    expect(
      textoSeguindoComentarioAlbum("Ana", "Slayer — Reign in Blood")
    ).toBe("Ana comentou em Slayer — Reign in Blood");
    expect(textoSeguindoMural("Ana", "Bruno")).toBe(
      "Ana escreveu no mural de Bruno"
    );
    expect(
      textoSeguindoBatalhaVoto("Ana", "Reign in Blood", "Thrash clássico")
    ).toBe("Ana votou em Reign in Blood na batalha Thrash clássico");
    expect(textoSeguindoBatalhaComentario("Ana", "Thrash clássico")).toBe(
      "Ana comentou na batalha Thrash clássico"
    );
  });
});

describe("colunaSeguindoAusente", () => {
  it("reconhece tabela ausente", () => {
    expect(
      colunaSeguindoAusente({
        code: "42P01",
        message: 'relation "seguindo" does not exist',
      })
    ).toBe(true);
  });
});
