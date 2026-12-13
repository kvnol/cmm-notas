import { describe, expect, it } from "vitest";
import {
  colunaNotificacoesAusente,
  textoCurtidaComentario,
  textoNotaTop,
  textoRespostaComentario,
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
