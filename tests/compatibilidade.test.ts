import { describe, expect, it } from "vitest";
import {
  calcularCompatibilidade,
  corCompatibilidade,
  extremosCompatibilidade,
  nivelCompatibilidade,
  pesoPosicaoTop,
  proximidadeNotas,
  type PerfilComparavel,
} from "@/lib/compatibilidade";

function perfil(
  parcial: Partial<PerfilComparavel> = {}
): PerfilComparavel {
  return {
    top_bandas: [],
    top_albuns: [],
    top_musicas: [],
    albuns: [],
    ...parcial,
  };
}

describe("compatibilidade entre padrinhos", () => {
  it("pinta o anel do branco ao vermelho do site, passando por amarelo e laranja", () => {
    expect(corCompatibilidade(0)).toBe("rgb(255, 255, 255)");
    expect(corCompatibilidade(33)).toBe("rgb(250, 204, 21)");
    expect(corCompatibilidade(66)).toBe("rgb(249, 115, 22)");
    expect(corCompatibilidade(100)).toBe("rgb(200, 16, 46)");
    expect(corCompatibilidade(-4)).toBe("rgb(255, 255, 255)");
    expect(corCompatibilidade(140)).toBe("rgb(200, 16, 46)");
  });

  it("classifica o percentual nos níveis do anel", () => {
    expect(nivelCompatibilidade(0)).toBe("muito baixa");
    expect(nivelCompatibilidade(19)).toBe("muito baixa");
    expect(nivelCompatibilidade(20)).toBe("baixa");
    expect(nivelCompatibilidade(40)).toBe("média");
    expect(nivelCompatibilidade(60)).toBe("alta");
    expect(nivelCompatibilidade(75)).toBe("muito alta");
    expect(nivelCompatibilidade(90)).toBe("super");
    expect(nivelCompatibilidade(100)).toBe("super");
  });

  it("dá 100% e nível super para perfis iguais", () => {
    const mesmo = perfil({
      top_bandas: ["Iron Maiden", "Slayer"],
      top_albuns: ["Pink Floyd — The Wall"],
      top_musicas: ["Pink Floyd — Comfortably Numb"],
      albuns: [
        { slug: "pink-floyd-the-wall", banda: "Pink Floyd", album: "The Wall", nota: 9 },
      ],
      votos_batalha: ["c1|i1", "c2|i2"],
    });
    const resultado = calcularCompatibilidade(mesmo, mesmo);
    expect(resultado?.percentual).toBe(100);
    expect(resultado?.nivel).toBe("super");
    expect(resultado?.bandas_em_comum).toBeGreaterThan(0);
    expect(resultado?.musicas_em_comum).toBe(1);
    expect(resultado?.notas_em_comum).toBe(1);
    expect(resultado?.votos_batalha_em_comum).toBe(2);
  });

  it("sobe a compatibilidade quando há votos iguais em batalhas", () => {
    const base = {
      top_bandas: ["Slayer"],
      top_albuns: ["Slayer — Reign in Blood"],
      top_musicas: ["Slayer — Raining Blood"],
      albuns: [
        {
          slug: "slayer-reign-in-blood",
          banda: "Slayer",
          album: "Reign in Blood",
          nota: 10,
        },
      ],
    };
    const semBatalha = calcularCompatibilidade(
      perfil({ ...base, votos_batalha: ["c1|a"] }),
      perfil({ ...base, votos_batalha: ["c1|b"] })
    );
    const comBatalha = calcularCompatibilidade(
      perfil({ ...base, votos_batalha: ["c1|a", "c2|x"] }),
      perfil({ ...base, votos_batalha: ["c1|a", "c2|x"] })
    );
    expect(comBatalha?.votos_batalha_em_comum).toBe(2);
    expect(semBatalha?.votos_batalha_em_comum).toBe(0);
    expect(comBatalha!.percentual).toBeGreaterThan(semBatalha!.percentual);
  });

  it("valoriza tops na mesma posição mais do que em posições diferentes", () => {
    expect(pesoPosicaoTop(0, 0, 5)).toBe(1);
    expect(pesoPosicaoTop(0, 4, 5)).toBeLessThan(pesoPosicaoTop(0, 1, 5));
    expect(pesoPosicaoTop(0, 1, 5)).toBeLessThan(1);

    const mesmaOrdem = calcularCompatibilidade(
      perfil({
        top_bandas: ["Iron Maiden", "Slayer", "Metallica"],
      }),
      perfil({
        top_bandas: ["Iron Maiden", "Slayer", "Metallica"],
      })
    );
    const ordemTrocada = calcularCompatibilidade(
      perfil({
        top_bandas: ["Iron Maiden", "Slayer", "Metallica"],
      }),
      perfil({
        top_bandas: ["Metallica", "Slayer", "Iron Maiden"],
      })
    );
    expect(mesmaOrdem!.percentual).toBeGreaterThan(ordemTrocada!.percentual);
  });

  it("conta mais quando as notas do mesmo álbum estão mais perto", () => {
    const base = {
      top_bandas: ["Pink Floyd"],
      top_albuns: ["Pink Floyd — The Wall"],
      top_musicas: ["Pink Floyd — Comfortably Numb"],
    };
    const perto = calcularCompatibilidade(
      perfil({
        ...base,
        albuns: [
          {
            slug: "pink-floyd-the-wall",
            banda: "Pink Floyd",
            album: "The Wall",
            nota: 9,
          },
        ],
      }),
      perfil({
        ...base,
        albuns: [
          {
            slug: "pink-floyd-the-wall",
            banda: "Pink Floyd",
            album: "The Wall",
            nota: 9.4,
          },
        ],
      })
    );
    const longe = calcularCompatibilidade(
      perfil({
        ...base,
        albuns: [
          {
            slug: "pink-floyd-the-wall",
            banda: "Pink Floyd",
            album: "The Wall",
            nota: 9,
          },
        ],
      }),
      perfil({
        ...base,
        albuns: [
          {
            slug: "pink-floyd-the-wall",
            banda: "Pink Floyd",
            album: "The Wall",
            nota: 2,
          },
        ],
      })
    );
    expect(perto).not.toBeNull();
    expect(longe).not.toBeNull();
    expect(perto!.percentual).toBeGreaterThan(longe!.percentual);
    expect(proximidadeNotas(9, 9.4)).toBeGreaterThan(proximidadeNotas(9, 2));
  });

  it("reconhece o mesmo álbum com sufixo de edição", () => {
    const resultado = calcularCompatibilidade(
      perfil({ top_albuns: ["Iron Maiden — The Number of the Beast (2015 Remaster)"] }),
      perfil({
        albuns: [
          {
            slug: "iron-maiden-the-number-of-the-beast",
            banda: "Iron Maiden",
            album: "The Number Of The Beast",
            nota: 8,
          },
        ],
      }),
      [
        {
          slug: "iron-maiden-the-number-of-the-beast",
          banda: "Iron Maiden",
          album: "The Number Of The Beast",
        },
      ]
    );
    expect(resultado?.albuns_em_comum).toBe(1);
  });

  it("devolve nulo quando nenhum dos dois tem dados musicais", () => {
    expect(calcularCompatibilidade(perfil(), perfil())).toBeNull();
  });

  it("fica baixa quando não há nada em comum", () => {
    const resultado = calcularCompatibilidade(
      perfil({
        top_bandas: ["Slayer"],
        top_musicas: ["Slayer — Raining Blood"],
        albuns: [
          { slug: "slayer-reign-in-blood", banda: "Slayer", album: "Reign in Blood", nota: 10 },
        ],
      }),
      perfil({
        top_bandas: ["ABBA"],
        top_musicas: ["ABBA — Dancing Queen"],
        albuns: [
          { slug: "abba-arrival", banda: "ABBA", album: "Arrival", nota: 8 },
        ],
      })
    );
    expect(resultado?.percentual).toBe(0);
    expect(resultado?.nivel).toBe("muito baixa");
  });
});

describe("extremosCompatibilidade", () => {
  it("separa top 5 mais e menos sem repetir pessoa", () => {
    const itens = [90, 80, 70, 60, 50, 40, 30, 20, 10, 5].map(
      (percentual, i) => ({
        id: `p${i}`,
        percentual,
      })
    );
    const { mais, menos } = extremosCompatibilidade(itens);
    expect(mais.map((p) => p.percentual)).toEqual([90, 80, 70, 60, 50]);
    expect(menos.map((p) => p.percentual)).toEqual([5, 10, 20, 30, 40]);
    const idsMais = new Set(mais.map((p) => p.id));
    expect(menos.some((p) => idsMais.has(p.id))).toBe(false);
  });

  it("omite o bloco de menos quando não sobra ninguém", () => {
    const { mais, menos } = extremosCompatibilidade([
      { id: "a", percentual: 80 },
      { id: "b", percentual: 20 },
    ]);
    expect(mais).toHaveLength(2);
    expect(menos).toHaveLength(0);
  });
});
