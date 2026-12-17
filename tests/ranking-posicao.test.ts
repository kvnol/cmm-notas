import { describe, expect, it } from "vitest";
import {
  formatarLegendaPosicoes,
  ordenarAlbunsPorMediaDesc,
  posicaoNoRecorteLocal,
  type PosicaoRankingItem,
} from "@/lib/ranking-posicao";

describe("ranking-posicao", () => {
  it("ordena por média desc e acha posição 1-based", () => {
    const rows = [
      { id: "a", media_padrinhos: 7 },
      { id: "b", media_padrinhos: 9.2 },
      { id: "c", media_padrinhos: 8 },
    ];
    const ord = ordenarAlbunsPorMediaDesc(rows);
    expect(ord.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(posicaoNoRecorteLocal(ord, "b")).toEqual({
      posicao: 1,
      total: 3,
    });
    expect(posicaoNoRecorteLocal(ord, "a")).toEqual({
      posicao: 3,
      total: 3,
    });
    expect(posicaoNoRecorteLocal(ord, "x")).toBeNull();
  });

  it("formata legenda compacta", () => {
    const itens: PosicaoRankingItem[] = [
      { chave: "geral", rotulo: "geral", posicao: 12, total: 200 },
      { chave: "ano:1986", rotulo: "de 1986", posicao: 3, total: 40 },
      {
        chave: "genero:Thrash",
        rotulo: "de Thrash",
        posicao: 5,
        total: 80,
      },
    ];
    expect(formatarLegendaPosicoes(itens)).toBe(
      "12º no geral · 3º em 1986 · 5º em Thrash"
    );
    expect(formatarLegendaPosicoes([])).toBeNull();
  });
});
