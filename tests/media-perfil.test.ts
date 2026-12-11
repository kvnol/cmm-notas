import { describe, expect, it } from "vitest";
import {
  mediaRecebidaTops,
  montarRankingMediasTops,
} from "@/lib/media-perfil";

describe("média do perfil pelas notas dos tops", () => {
  it("calcula a média de todas as notas recebidas", () => {
    expect(mediaRecebidaTops([8.5, 9, 6.2])).toEqual({ media: 7.9, qtd: 3 });
    expect(mediaRecebidaTops([])).toEqual({ media: null, qtd: 0 });
  });

  it("monta o top 10 de maiores e menores médias", () => {
    const padrinhos = Array.from({ length: 12 }, (_, i) => ({
      id: `p${i + 1}`,
      nome: `Padrinho ${String(i + 1).padStart(2, "0")}`,
    }));
    const notas = padrinhos.flatMap((p, i) => [
      { alvo_id: p.id, nota: i + 1 },
      { alvo_id: p.id, nota: i + 1 },
    ]);
    notas.push({ alvo_id: "inativo", nota: 10 });

    const ranking = montarRankingMediasTops(notas, padrinhos);

    expect(ranking.maiores).toHaveLength(10);
    expect(ranking.menores).toHaveLength(10);
    expect(ranking.maiores.map((p) => p.id)).toEqual([
      "p12",
      "p11",
      "p10",
      "p9",
      "p8",
      "p7",
      "p6",
      "p5",
      "p4",
      "p3",
    ]);
    expect(ranking.menores.map((p) => p.id)).toEqual([
      "p1",
      "p2",
      "p3",
      "p4",
      "p5",
      "p6",
      "p7",
      "p8",
      "p9",
      "p10",
    ]);
    expect(ranking.maiores[0]?.media).toBe(12);
    expect(ranking.menores[0]?.media).toBe(1);
  });

  it("desempata pela quantidade de notas e ignora alvo sem cadastro ativo", () => {
    const ranking = montarRankingMediasTops(
      [
        { alvo_id: "a", nota: 8 },
        { alvo_id: "b", nota: 8 },
        { alvo_id: "b", nota: 8 },
        { alvo_id: "c", nota: 4 },
      ],
      [
        { id: "a", nome: "Ana" },
        { id: "b", nome: "Bruno" },
        { id: "c", nome: "Caio" },
      ]
    );

    expect(ranking.maiores.map((p) => p.nome)).toEqual(["Bruno", "Ana", "Caio"]);
    expect(ranking.menores.map((p) => p.nome)).toEqual(["Caio", "Bruno", "Ana"]);
  });
});
