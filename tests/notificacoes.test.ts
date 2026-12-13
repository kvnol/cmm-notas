import { describe, expect, it } from "vitest";
import {
  colunaNotificacoesAusente,
  idsComNotaMaior,
  textoCurtidaComentario,
  textoNotaMenor,
  textoNotaTop,
  textoNovoAlbum,
  textoNovoPadrinho,
  textoRecadoPerfil,
  textoRespostaComentario,
  textoRespostaMural,
} from "@/lib/notificacoes";

describe("textos de notificação", () => {
  it("monta mensagens concretas sem dados sigilosos", () => {
    expect(textoRespostaComentario("Ana", "Slayer — Reign in Blood")).toBe(
      "Ana respondeu seu comentário em Slayer — Reign in Blood"
    );
    expect(textoCurtidaComentario("Ana", "Slayer — Reign in Blood")).toBe(
      "Ana curtiu seu comentário em Slayer — Reign in Blood"
    );
    expect(textoNotaTop("Ana", 9.5, "bandas")).toBe(
      "Ana deu nota 9.5 no seu top de bandas"
    );
    expect(textoNotaMenor("Ana", "Reign in Blood")).toBe(
      "Ana deu uma nota menor que a sua no álbum Reign in Blood"
    );
    expect(textoRecadoPerfil("Ana")).toBe(
      "Ana deixou um recado no seu mural"
    );
    expect(textoRespostaMural("Ana")).toBe(
      "Ana respondeu seu recado no mural"
    );
    expect(textoNovoPadrinho("Ana")).toBe(
      "Ana se cadastrou no Padrinhos CMM"
    );
    expect(textoNovoAlbum("Slayer", "Reign in Blood")).toBe(
      "Novo álbum no catálogo: Slayer — Reign in Blood"
    );
  });

  it("avisa só quem já tinha nota maior", () => {
    expect(
      idsComNotaMaior(
        [
          { padrinho_id: "eu", nota: 6 },
          { padrinho_id: "a", nota: 9 },
          { padrinho_id: "b", nota: 6 },
          { padrinho_id: "c", nota: 10 },
        ],
        7,
        "eu"
      )
    ).toEqual(["a", "c"]);
  });
});

describe("colunaNotificacoesAusente", () => {
  it("reconhece tabela ausente", () => {
    expect(
      colunaNotificacoesAusente({
        code: "42P01",
        message: 'relation "notificacoes" does not exist',
      })
    ).toBe(true);
  });
});
