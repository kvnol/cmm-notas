import { describe, expect, it } from "vitest";
import {
  ITENS_POR_BATALHA,
  TOTAL_RODADAS,
  escolherFinalistas,
  escolherVencedor,
  escolherVencedorEntre,
  embaralhar,
  janelasRodadas,
  nomeRodada,
  parearIds,
  slugDeTitulo,
} from "@/lib/batalhas";

describe("batalhas — chaveamento", () => {
  it("tem 24 itens, 12/6 e final tripla (3 rodadas)", () => {
    expect(ITENS_POR_BATALHA).toBe(24);
    expect(TOTAL_RODADAS).toBe(3);
    const ids = Array.from({ length: 24 }, (_, i) => `i${i}`);
    const r1 = parearIds(ids);
    expect(r1).toHaveLength(12);
    const r2 = parearIds(r1.map((p) => p.item_a_id));
    expect(r2).toHaveLength(6);
  });

  it("empate no confronto usa total da batalha", () => {
    expect(escolherVencedor("a", "b", 3, 5)).toBe("b");
    expect(escolherVencedor("a", "b", 5, 3)).toBe("a");
    expect(escolherVencedor("a", "b", 2, 2, 44, 30)).toBe("a");
    expect(escolherVencedor("a", "b", 2, 2, 10, 40)).toBe("b");
    expect(escolherVencedor("a", "b", 2, 2, 10, 10)).toBe("a");

    expect(
      escolherVencedorEntre(
        ["a", "b", "c"],
        new Map([
          ["a", 1],
          ["b", 1],
          ["c", 1],
        ]),
        new Map([
          ["a", 10],
          ["b", 14],
          ["c", 20],
        ])
      )
    ).toBe("c");
  });

  it("finalistas = top 3 por votos totais", () => {
    const semi = ["a", "b", "c", "d", "e", "f"];
    const totais = new Map([
      ["a", 10],
      ["b", 40],
      ["c", 25],
      ["d", 5],
      ["e", 30],
      ["f", 20],
    ]);
    expect(escolherFinalistas(semi, totais)).toEqual(["b", "e", "c"]);
  });

  it("divide o prazo em 3 janelas iguais", () => {
    const inicio = new Date("2026-01-01T00:00:00Z");
    const fim = new Date("2026-01-04T00:00:00Z");
    const j = janelasRodadas(inicio, fim);
    expect(j).toHaveLength(3);
    expect(j[0].inicio.toISOString()).toBe(inicio.toISOString());
    expect(j[2].fim.toISOString()).toBe(fim.toISOString());
    expect(j[0].fim.getTime()).toBe(j[1].inicio.getTime());
  });

  it("embaralha preservando elementos", () => {
    const orig = [1, 2, 3, 4, 5];
    let i = 0;
    const seq = [0.9, 0.1, 0.5, 0.2, 0.8];
    const out = embaralhar(orig, () => seq[i++] ?? 0);
    expect([...out].sort()).toEqual(orig);
    expect(out).not.toEqual(orig);
  });

  it("nomes e slug", () => {
    expect(nomeRodada(1)).toMatch(/Quartas/i);
    expect(nomeRodada(2)).toMatch(/Semi/i);
    expect(nomeRodada(3)).toMatch(/Final/i);
    expect(slugDeTitulo("Melhor Riff dos Anos 80!")).toBe(
      "melhor-riff-dos-anos-80"
    );
  });
});
