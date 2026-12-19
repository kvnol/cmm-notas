import { describe, expect, it } from "vitest";
import {
  arredondarPercentual,
  atingeLimiarConfianca,
  calcularCompatibilidade,
  COMPATIBILIDADE_VERSAO,
  confiancaGlobal,
  corCompatibilidade,
  corTextoCompatibilidade,
  elegivelParaExtremos,
  EPS_CONFIANCA,
  estadoExibicaoCompatibilidade,
  extremosCompatibilidade,
  generoUtilParaCompatibilidade,
  K_CONFIANCA_BATALHA,
  K_CONFIANCA_NOTAS,
  K_CONFIANCA_TOP,
  MIN_CONFIANCA_GLOBAL,
  MIN_INTERSECAO_BATALHA,
  MIN_INTERSECAO_NOTAS,
  MIN_ITENS_TOP,
  nivelCompatibilidade,
  pesoPosicaoTop,
  pesosDinamicos,
  proximidadeNotas,
  scoreBatalhasConcordancia,
  scoreNotasIntersecao,
  TOP_POSICAO,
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

function album(
  slug: string,
  banda: string,
  nome: string,
  nota: number
) {
  return { slug, banda, album: nome, nota };
}

describe("compatibilidade entre padrinhos", () => {
  it("pinta o anel do cinza ao vermelho do site, passando por amarelo e laranja", () => {
    expect(corCompatibilidade(0)).toBe("rgb(163, 163, 163)");
    expect(corCompatibilidade(33)).toBe("rgb(250, 204, 21)");
    expect(corCompatibilidade(66)).toBe("rgb(249, 115, 22)");
    expect(corCompatibilidade(100)).toBe("rgb(200, 16, 46)");
    expect(corCompatibilidade(-4)).toBe("rgb(163, 163, 163)");
    expect(corCompatibilidade(140)).toBe("rgb(200, 16, 46)");
  });

  it("pinta o percentual em texto com a mesma escala do anel", () => {
    expect(corTextoCompatibilidade(0)).toBe(
      "color-mix(in srgb, rgb(var(--cmm-compat-33)) 0%, rgb(var(--cmm-compat-0)))"
    );
    expect(corTextoCompatibilidade(33)).toBe(
      "color-mix(in srgb, rgb(var(--cmm-compat-33)) 100%, rgb(var(--cmm-compat-0)))"
    );
    expect(corTextoCompatibilidade(66)).toBe(
      "color-mix(in srgb, rgb(var(--cmm-compat-66)) 100%, rgb(var(--cmm-compat-33)))"
    );
    expect(corTextoCompatibilidade(100)).toBe(
      "color-mix(in srgb, rgb(var(--cmm-compat-100)) 100%, rgb(var(--cmm-compat-66)))"
    );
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

  it("redistribui pesos base e pondera pela confiança da amostra", () => {
    expect(
      pesosDinamicos([
        { id: "notas", confianca: 1 },
        { id: "top", confianca: 1 },
      ])
    ).toEqual({
      notas: 0.5 / 0.8,
      top: 0.3 / 0.8,
      batalha: 0,
    });
    expect(pesosDinamicos([{ id: "notas", confianca: 1 }])).toEqual({
      notas: 1,
      top: 0,
      batalha: 0,
    });
    const mistos = pesosDinamicos([
      { id: "notas", confianca: 2 / (2 + K_CONFIANCA_NOTAS) },
      { id: "top", confianca: 1 },
    ]);
    expect(mistos.top).toBeGreaterThan(mistos.notas);
  });

  it("massa de evidência global não normaliza pilar único para 100%", () => {
    // 2 batalhas sozinhas: w·c = 0,2 × 0,5 = 0,1 < limiar
    expect(
      confiancaGlobal([
        { id: "batalha", confianca: 2 / (2 + K_CONFIANCA_BATALHA) },
      ])
    ).toBeCloseTo(0.1, 5);
    expect(
      confiancaGlobal([
        { id: "notas", confianca: 2 / (2 + K_CONFIANCA_NOTAS) },
      ])
    ).toBeLessThan(MIN_CONFIANCA_GLOBAL);
  });

  it("separa concordância (P) da confiança por tamanho de amostra", () => {
    const a = new Map([
      ["x", 9],
      ["y", 8],
      ["z", 7],
    ]);
    const b = new Map([
      ["x", 8.5],
      ["y", 7],
      ["z", 9],
      ["outro", 5],
    ]);
    const r = scoreNotasIntersecao(a, b, K_CONFIANCA_NOTAS);
    expect(r?.comuns).toBe(3);
    expect(r!.score).toBeCloseTo(1 - (0.5 + 1 + 2) / 3 / 10, 5);
    expect(r!.confianca).toBeCloseTo(3 / (3 + K_CONFIANCA_NOTAS), 5);
    expect(scoreNotasIntersecao(a, new Map([["nenhum", 10]]))).toBeNull();
  });

  it("dá compatibilidade alta para perfis iguais com amostra de notas", () => {
    const albuns = Array.from({ length: 20 }, (_, i) =>
      album(`a${i}`, "Band", `Album ${i}`, 9)
    );
    const mesmo = perfil({
      top_bandas: ["Iron Maiden", "Slayer"],
      top_albuns: ["Pink Floyd — The Wall", "Slayer — Reign in Blood"],
      top_musicas: [
        "Pink Floyd — Comfortably Numb",
        "Slayer — Raining Blood",
      ],
      albuns,
      votos_batalha: ["c1|i1", "c2|i2"],
    });
    const resultado = calcularCompatibilidade(mesmo, mesmo);
    expect(resultado?.evidencia_suficiente).toBe(true);
    expect(resultado?.percentual).toBeGreaterThanOrEqual(75);
    expect(["muito alta", "alta", "super"]).toContain(resultado?.nivel);
    expect(resultado?.notas_em_comum).toBe(20);
    expect(resultado?.votos_batalha_em_comum).toBe(2);

    const maduro = perfil({
      top_bandas: ["Iron Maiden", "Slayer"],
      top_albuns: ["Pink Floyd — The Wall", "Slayer — Reign in Blood"],
      top_musicas: [
        "Pink Floyd — Comfortably Numb",
        "Slayer — Raining Blood",
      ],
      albuns: Array.from({ length: 40 }, (_, i) =>
        album(`a${i}`, "Band", `Album ${i}`, 9)
      ),
      votos_batalha: Array.from({ length: 12 }, (_, i) => `c${i}|x`),
    });
    const superMatch = calcularCompatibilidade(maduro, maduro);
    expect(superMatch?.percentual).toBeGreaterThanOrEqual(90);
    expect(superMatch?.nivel).toBe("super");
    expect(superMatch?.evidencia_suficiente).toBe(true);
  });

  it("com poucos álbuns em comum e tops iguais, fica em faixa saudável (cold start)", () => {
    const baseTops = {
      top_bandas: ["Iron Maiden", "Slayer", "Metallica"],
      top_albuns: [
        "Iron Maiden — The Number of the Beast",
        "Slayer — Reign in Blood",
      ],
      top_musicas: ["Slayer — Raining Blood", "Metallica — Master of Puppets"],
    };
    const resultado = calcularCompatibilidade(
      perfil({
        ...baseTops,
        albuns: [
          album("reign", "Slayer", "Reign in Blood", 9),
          album("south", "Slayer", "South of Heaven", 8),
          album("master", "Metallica", "Master of Puppets", 9),
        ],
      }),
      perfil({
        ...baseTops,
        albuns: [
          album("reign", "Slayer", "Reign in Blood", 8.5),
          album("south", "Slayer", "South of Heaven", 8),
          album("master", "Metallica", "Master of Puppets", 9.5),
          album("outro", "ABBA", "Arrival", 6),
        ],
      })
    );
    expect(resultado?.notas_em_comum).toBe(3);
    expect(resultado!.evidencia_suficiente).toBe(true);
    expect(resultado!.percentual).toBeGreaterThanOrEqual(70);
  });

  it("sobe a compatibilidade quando há votos iguais em batalhas", () => {
    const base = {
      top_bandas: ["Slayer", "Metallica"],
      top_albuns: [
        "Slayer — Reign in Blood",
        "Metallica — Master of Puppets",
      ],
      albuns: [
        album("slayer-reign-in-blood", "Slayer", "Reign in Blood", 10),
        album("south", "Slayer", "South of Heaven", 9),
        album("master", "Metallica", "Master of Puppets", 9),
      ],
    };
    const discorda = calcularCompatibilidade(
      perfil({ ...base, votos_batalha: ["c1|a", "c2|x", "c3|p"] }),
      perfil({ ...base, votos_batalha: ["c1|b", "c2|y", "c3|q"] })
    );
    const concorda = calcularCompatibilidade(
      perfil({ ...base, votos_batalha: ["c1|a", "c2|x", "c3|p"] }),
      perfil({ ...base, votos_batalha: ["c1|a", "c2|x", "c3|p"] })
    );
    expect(concorda!.percentual).toBeGreaterThan(discorda!.percentual);
    expect(scoreBatalhasConcordancia(["c1|a"], ["c1|b"])?.score).toBe(0);
    const umIgual = scoreBatalhasConcordancia(["c1|a"], ["c1|a"]);
    expect(umIgual?.score).toBe(1);
    expect(umIgual?.confianca).toBeCloseTo(1 / (1 + K_CONFIANCA_BATALHA), 5);
  });

  it(`pilar de notas só entra no peso com ≥${MIN_INTERSECAO_NOTAS} álbuns em comum`, () => {
    const umAlbum = calcularCompatibilidade(
      perfil({
        top_bandas: ["Slayer", "Metallica"],
        albuns: [album("reign", "Slayer", "Reign in Blood", 10)],
      }),
      perfil({
        top_bandas: ["Slayer", "Metallica"],
        albuns: [album("reign", "Slayer", "Reign in Blood", 10)],
      })
    );
    expect(umAlbum?.notas_em_comum).toBe(1);
    const soTop = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer", "Metallica"] }),
      perfil({ top_bandas: ["Slayer", "Metallica"] })
    );
    expect(umAlbum!.percentual).toBe(soTop!.percentual);
  });

  it(`pilar de batalhas só entra no peso com ≥${MIN_INTERSECAO_BATALHA} confrontos`, () => {
    const base = { top_bandas: ["Slayer", "Metallica"] };
    const umConfronto = calcularCompatibilidade(
      perfil({ ...base, votos_batalha: ["c1|a"] }),
      perfil({ ...base, votos_batalha: ["c1|a"] })
    );
    const soTop = calcularCompatibilidade(perfil(base), perfil(base));
    expect(umConfronto?.votos_batalha_em_comum).toBe(1);
    expect(umConfronto!.percentual).toBe(soTop!.percentual);
  });

  it(`Top 5 com 1 item igual: piso ${MIN_ITENS_TOP} não atendido, pilar fora`, () => {
    const umItem = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer"] }),
      perfil({ top_bandas: ["Slayer"] })
    );
    expect(umItem?.evidencia_suficiente).toBe(false);
    expect(umItem?.confianca_global).toBe(0);
    expect(umItem?.percentual).toBe(0);
  });

  it("dois pilares mínimos ainda podem ser poucos dados (2 notas + 2 batalhas)", () => {
    // C = 0,5·(2/7) + 0,2·(2/4) ≈ 0,143 + 0,1 = 0,243 < 0,3
    const r = calcularCompatibilidade(
      perfil({
        albuns: [
          album("a", "Band", "A", 9),
          album("b", "Band", "B", 8),
        ],
        votos_batalha: ["c1|x", "c2|y"],
      }),
      perfil({
        albuns: [
          album("a", "Band", "A", 9),
          album("b", "Band", "B", 8),
        ],
        votos_batalha: ["c1|x", "c2|y"],
      })
    );
    expect(r?.percentual).toBe(100);
    expect(r?.confianca_global).toBeCloseTo(0.5 * (2 / 7) + 0.2 * 0.5, 4);
    expect(r?.confianca_global).toBeLessThan(MIN_CONFIANCA_GLOBAL);
    expect(r?.evidencia_suficiente).toBe(false);
  });

  it("só Notas com 8 álbuns idênticos: limite mínimo de suficiência", () => {
    // C = 0,5 · 8/13 ≈ 0,3077 ≥ 0,3
    const albuns = Array.from({ length: 8 }, (_, i) =>
      album(`a${i}`, "Band", `Album ${i}`, 9)
    );
    const r = calcularCompatibilidade(
      perfil({ albuns }),
      perfil({ albuns })
    );
    expect(r?.notas_em_comum).toBe(8);
    expect(r?.confianca_global).toBeCloseTo(0.5 * (8 / 13), 4);
    expect(r?.evidencia_suficiente).toBe(true);
    expect(r?.percentual).toBe(100);

    const sete = Array.from({ length: 7 }, (_, i) =>
      album(`a${i}`, "Band", `Album ${i}`, 9)
    );
    const abaixo = calcularCompatibilidade(
      perfil({ albuns: sete }),
      perfil({ albuns: sete })
    );
    expect(abaixo?.confianca_global).toBeLessThan(MIN_CONFIANCA_GLOBAL);
    expect(abaixo?.evidencia_suficiente).toBe(false);
  });

  it("Top 5 ou Batalhas sozinhos nunca atingem o limiar (teto de C)", () => {
    const soBatalhas = calcularCompatibilidade(
      perfil({
        votos_batalha: Array.from({ length: 20 }, (_, i) => `c${i}|x`),
      }),
      perfil({
        votos_batalha: Array.from({ length: 20 }, (_, i) => `c${i}|x`),
      })
    );
    expect(soBatalhas?.percentual).toBe(100);
    expect(soBatalhas!.confianca_global).toBeLessThanOrEqual(0.2);
    expect(soBatalhas?.evidencia_suficiente).toBe(false);

    const soTop = calcularCompatibilidade(
      perfil({
        top_bandas: ["A", "B", "C", "D", "E"],
      }),
      perfil({
        top_bandas: ["A", "B", "C", "D", "E"],
      })
    );
    expect(soTop?.percentual).toBe(100);
    expect(soTop!.confianca_global).toBeCloseTo(0.3 * (5 / 7), 4);
    expect(soTop?.evidencia_suficiente).toBe(false);
  });

  it("arredonda percentual half-up sem arredondamentos intermediários", () => {
    // Exemplo documentado: 80,51 → 81 (longe da fronteira .5 ambígua)
    expect(arredondarPercentual(0.8051)).toBe(81);
    expect(arredondarPercentual(0.8049)).toBe(80);
    expect(arredondarPercentual(0.805)).toBe(81);
    // Fronteira float: 0,285*100 pode virar 28,499999… sem epsilon → 29
    expect(arredondarPercentual(0.285)).toBe(29);
    // Abaixo da fronteira: epsilon não empurra para cima
    expect(arredondarPercentual(0.284)).toBe(28);
    expect(arredondarPercentual(0.2849999)).toBe(28);
  });

  it("limiar de C: epsilon corrige float sem promover valores abaixo", () => {
    expect(atingeLimiarConfianca(0.3)).toBe(true);
    expect(atingeLimiarConfianca(0.3 - EPS_CONFIANCA / 2)).toBe(true);
    expect(atingeLimiarConfianca(0.2999999)).toBe(false);
    expect(atingeLimiarConfianca(MIN_CONFIANCA_GLOBAL - 1e-6)).toBe(false);
  });

  it("piso do Top exige ≥2 itens nos dois lados", () => {
    const assimetrico = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer", "Metallica"] }),
      perfil({ top_bandas: ["Slayer"] })
    );
    expect(assimetrico?.evidencia_suficiente).toBe(false);
    expect(assimetrico?.confianca_global).toBe(0);
  });

  it("grava versão do algoritmo e pilares ativos no resultado", () => {
    const r = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer", "Metallica"] }),
      perfil({ top_bandas: ["Slayer", "Metallica"] })
    );
    expect(r?.algoritmo_versao).toBe(COMPATIBILIDADE_VERSAO);
    expect(r?.pilares_ativos).toEqual(["top"]);
  });

  it("valoriza tops na mesma posição mais do que em posições diferentes", () => {
    expect(pesoPosicaoTop(0, 0, 5)).toBe(1);
    expect(pesoPosicaoTop(0, 4, 5)).toBe(TOP_POSICAO.piso);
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

  it("conta afinidade parcial de Top 5 pela mesma banda (álbum diferente)", () => {
    const soAlbumExato = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
      }),
      perfil({
        top_albuns: ["ABBA — Arrival", "Queen — Night at the Opera"],
      })
    );
    const mesmaBanda = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
      }),
      perfil({
        top_albuns: [
          "Slayer — South of Heaven",
          "Metallica — Ride the Lightning",
        ],
      })
    );
    expect(mesmaBanda!.percentual).toBeGreaterThan(
      soAlbumExato?.percentual ?? 0
    );
  });

  it("conta afinidade de Top 5 pelo gênero do cadastro do álbum", () => {
    const catalogo = [
      {
        slug: "reign",
        banda: "Slayer",
        album: "Reign in Blood",
        generos: ["Thrash", "Speed Metal"],
      },
      {
        slug: "master",
        banda: "Metallica",
        album: "Master of Puppets",
        generos: ["Thrash", "Heavy Metal"],
      },
      {
        slug: "south",
        banda: "Slayer",
        album: "South of Heaven",
        generos: ["Thrash"],
      },
      {
        slug: "ride",
        banda: "Metallica",
        album: "Ride the Lightning",
        generos: ["Thrash"],
      },
      {
        slug: "arrival",
        banda: "ABBA",
        album: "Arrival",
        generos: ["Pop", "Disco"],
      },
      {
        slug: "opera",
        banda: "Queen",
        album: "A Night at the Opera",
        generos: ["Pop", "Rock"],
      },
    ];
    const mesmoGenero = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
        top_albuns_slug: ["reign", "master"],
      }),
      perfil({
        top_albuns: [
          "Slayer — South of Heaven",
          "Metallica — Ride the Lightning",
        ],
        top_albuns_slug: ["south", "ride"],
      }),
      catalogo
    );
    const generoDistinto = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
        top_albuns_slug: ["reign", "master"],
      }),
      perfil({
        top_albuns: ["ABBA — Arrival", "Queen — A Night at the Opera"],
        top_albuns_slug: ["arrival", "opera"],
      }),
      catalogo
    );
    // Mesma banda já dá 0,5; gênero entra quando bandas diferem — aqui
    // comparamos que match parcial/gênero > zero vs distinto
    expect(mesmoGenero!.percentual).toBeGreaterThan(
      generoDistinto?.percentual ?? 0
    );
  });

  it("ignora gêneros genéricos (Rock/Metal) na afinidade 0,25", () => {
    expect(generoUtilParaCompatibilidade("Thrash")).toBe(true);
    expect(generoUtilParaCompatibilidade("Doom")).toBe(true);
    expect(generoUtilParaCompatibilidade("Rock")).toBe(false);
    expect(generoUtilParaCompatibilidade("Metal")).toBe(false);
    expect(generoUtilParaCompatibilidade("Pop")).toBe(false);

    const catalogo = [
      {
        slug: "reign",
        banda: "Slayer",
        album: "Reign in Blood",
        generos: ["Metal", "Rock"],
      },
      {
        slug: "paranoid",
        banda: "Black Sabbath",
        album: "Paranoid",
        generos: ["Metal", "Rock"],
      },
      {
        slug: "south",
        banda: "Slayer",
        album: "South of Heaven",
        generos: ["Metal", "Rock"],
      },
      {
        slug: "master",
        banda: "Metallica",
        album: "Master of Puppets",
        generos: ["Metal", "Rock"],
      },
    ];
    const soGenerico = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Black Sabbath — Paranoid",
        ],
        top_albuns_slug: ["reign", "paranoid"],
      }),
      perfil({
        top_albuns: [
          "Metallica — Master of Puppets",
          "Slayer — South of Heaven",
        ],
        top_albuns_slug: ["master", "south"],
      }),
      catalogo
    );
    // Slayer em comum via parcial no 2º vs 1º? south/reign mesma banda —
    // garante só que Rock/Metal sozinhos não salvam o casal sem overlap de banda
    const soGenericoPuro = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
        top_albuns_slug: ["reign", "master"],
      }),
      perfil({
        top_albuns: [
          "Black Sabbath — Paranoid",
          "Deep Purple — Machine Head",
        ],
        top_albuns_slug: ["paranoid", "machine"],
      }),
      [
        ...catalogo,
        {
          slug: "machine",
          banda: "Deep Purple",
          album: "Machine Head",
          generos: ["Metal", "Rock"],
        },
      ]
    );
    expect(soGenericoPuro?.percentual ?? 0).toBe(0);
    expect(soGenerico).not.toBeNull();
  });

  it("conta mais quando as notas do mesmo álbum estão mais perto", () => {
    const base = {
      top_bandas: ["Pink Floyd", "Slayer"],
      top_albuns: [
        "Pink Floyd — The Wall",
        "Slayer — Reign in Blood",
      ],
    };
    const perto = calcularCompatibilidade(
      perfil({
        ...base,
        albuns: [
          album("pink-floyd-the-wall", "Pink Floyd", "The Wall", 9),
          album("animals", "Pink Floyd", "Animals", 8),
        ],
      }),
      perfil({
        ...base,
        albuns: [
          album("pink-floyd-the-wall", "Pink Floyd", "The Wall", 9.4),
          album("animals", "Pink Floyd", "Animals", 8.2),
        ],
      })
    );
    const longe = calcularCompatibilidade(
      perfil({
        ...base,
        albuns: [
          album("pink-floyd-the-wall", "Pink Floyd", "The Wall", 9),
          album("animals", "Pink Floyd", "Animals", 8),
        ],
      }),
      perfil({
        ...base,
        albuns: [
          album("pink-floyd-the-wall", "Pink Floyd", "The Wall", 2),
          album("animals", "Pink Floyd", "Animals", 1),
        ],
      })
    );
    expect(perto!.percentual).toBeGreaterThan(longe!.percentual);
    expect(proximidadeNotas(9, 9.4)).toBeGreaterThan(proximidadeNotas(9, 2));
  });

  it("reconhece o mesmo álbum com sufixo de edição", () => {
    const resultado = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Pink Floyd — The Wall (Remaster)",
          "Slayer — Reign in Blood",
        ],
      }),
      perfil({
        top_albuns: [
          "Pink Floyd — The Wall",
          "Slayer — Reign in Blood",
        ],
      }),
      [
        {
          slug: "the-wall",
          banda: "Pink Floyd",
          album: "The Wall",
        },
        {
          slug: "reign",
          banda: "Slayer",
          album: "Reign in Blood",
        },
      ]
    );
    expect(resultado?.albuns_em_comum).toBe(2);
  });

  it("devolve nulo quando nenhum dos dois tem dados musicais", () => {
    expect(calcularCompatibilidade(perfil(), perfil())).toBeNull();
  });

  it("marca evidência insuficiente quando não há overlap útil", () => {
    const resultado = calcularCompatibilidade(
      perfil({
        top_bandas: ["Slayer", "Metallica"],
        albuns: [
          album("slayer-reign-in-blood", "Slayer", "Reign in Blood", 10),
        ],
      }),
      perfil({
        top_bandas: ["ABBA", "Queen"],
        albuns: [album("abba-arrival", "ABBA", "Arrival", 8)],
      })
    );
    expect(resultado?.percentual).toBe(0);
    // Top ativo com score 0 ainda gera massa w·c; 2 itens → c = 2/4 = 0,5 → C = 0,15
    expect(resultado!.confianca_global).toBeLessThan(MIN_CONFIANCA_GLOBAL);
    expect(resultado?.evidencia_suficiente).toBe(false);
  });

  it("não zera só porque votaram em álbuns diferentes (redistribui notas)", () => {
    const resultado = calcularCompatibilidade(
      perfil({
        top_bandas: ["Iron Maiden", "Slayer"],
        albuns: [album("reign", "Slayer", "Reign in Blood", 10)],
      }),
      perfil({
        top_bandas: ["Iron Maiden", "Slayer"],
        albuns: [album("number", "Iron Maiden", "Number of the Beast", 9)],
      })
    );
    expect(resultado?.notas_em_comum).toBe(0);
    expect(resultado!.percentual).toBeGreaterThan(0);
  });

  it("exemplo numérico documentado (listas de 3, mesmas posições)", () => {
    // Premissas: Top álbuns com 3 itens cada nas posições 0,1,2.
    // Notas 8/7, 9/9, 5/8 → P = 0,8666…; c_n = 3/8 = 0,375
    // Top (1+1+0,5)/3 = 0,8333…; n̄ = 3; c_t = 3/5 = 0,6
    // Batalhas 2/3; c_b = 3/5 = 0,6
    // C = 0,4875 ≥ 0,3
    // bruto = (0,1875·P + 0,18·S_t + 0,12·S_b) / 0,4875 = 0,8051…
    // half-up: 80,51 → 81%
    const a = perfil({
      top_albuns: [
        "Slayer — Reign in Blood",
        "Metallica — Master of Puppets",
        "Slayer — South of Heaven",
      ],
      albuns: [
        album("reign", "Slayer", "Reign in Blood", 8),
        album("master", "Metallica", "Master of Puppets", 9),
        album("south", "Slayer", "South of Heaven", 5),
      ],
      votos_batalha: ["c1|x", "c2|y", "c3|a"],
    });
    const b = perfil({
      top_albuns: [
        "Slayer — Reign in Blood",
        "Metallica — Master of Puppets",
        "Slayer — Seasons in the Abyss",
      ],
      albuns: [
        album("reign", "Slayer", "Reign in Blood", 7),
        album("master", "Metallica", "Master of Puppets", 9),
        album("south", "Slayer", "South of Heaven", 8),
      ],
      votos_batalha: ["c1|x", "c2|y", "c3|b"],
    });
    const r = calcularCompatibilidade(a, b);
    expect(r?.notas_em_comum).toBe(3);
    expect(r?.votos_batalha_em_comum).toBe(3);
    expect(r?.confianca_global).toBeCloseTo(0.4875, 4);
    expect(r?.evidencia_suficiente).toBe(true);
    expect(r?.percentual).toBe(81);
    expect(r?.nivel).toBe("muito alta");
    expect(K_CONFIANCA_TOP).toBe(2);
  });
});

describe("extremosCompatibilidade", () => {
  it("não ranqueia pares sem evidência suficiente (100% e 0% fracos)", () => {
    const fraco100 = calcularCompatibilidade(
      perfil({
        albuns: [
          album("a", "Band", "A", 9),
          album("b", "Band", "B", 8),
        ],
      }),
      perfil({
        albuns: [
          album("a", "Band", "A", 9),
          album("b", "Band", "B", 8),
        ],
      })
    );
    expect(fraco100?.percentual).toBe(100);
    expect(elegivelParaExtremos(fraco100!)).toBe(false);

    // Pilar único discordante + amostra fraca: 0% também fica fora do “menos”
    const fraco0 = calcularCompatibilidade(
      perfil({
        albuns: [
          album("a", "Band", "A", 10),
          album("b", "Band", "B", 10),
        ],
      }),
      perfil({
        albuns: [
          album("a", "Band", "A", 0),
          album("b", "Band", "B", 0),
        ],
      })
    );
    expect(fraco0?.percentual).toBe(0);
    expect(fraco0?.evidencia_suficiente).toBe(false);
    expect(elegivelParaExtremos(fraco0!)).toBe(false);

    const forte = calcularCompatibilidade(
      perfil({
        albuns: Array.from({ length: 8 }, (_, i) =>
          album(`a${i}`, "Band", `Album ${i}`, 9)
        ),
      }),
      perfil({
        albuns: Array.from({ length: 8 }, (_, i) =>
          album(`a${i}`, "Band", `Album ${i}`, 9)
        ),
      })
    );
    expect(elegivelParaExtremos(forte!)).toBe(true);

    const pontuados = [fraco100!, fraco0!, forte!]
      .filter(elegivelParaExtremos)
      .map((c, i) => ({ id: `p${i}`, percentual: c.percentual }));
    const { mais, menos } = extremosCompatibilidade(pontuados);
    expect(mais).toHaveLength(1);
    expect(mais[0]!.percentual).toBe(100);
    expect(menos).toHaveLength(0);
  });

  it("estados de UI: overlap abaixo do piso vs nada em comum", () => {
    // 1 álbum em comum, nada mais → poucos (C = 0, abaixo do piso)
    const umAlbum = calcularCompatibilidade(
      perfil({ albuns: [album("a", "Band", "A", 9)] }),
      perfil({ albuns: [album("a", "Band", "A", 9)] })
    );
    expect(umAlbum?.notas_em_comum).toBe(1);
    expect(umAlbum?.confianca_global).toBe(0);
    expect(estadoExibicaoCompatibilidade(umAlbum!)).toBe("poucos");

    // Top 5 com 1 item igual → poucos (match existe, lista abaixo do piso)
    const umTop = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer"] }),
      perfil({ top_bandas: ["Slayer"] })
    );
    expect(umTop?.bandas_em_comum).toBe(1);
    expect(estadoExibicaoCompatibilidade(umTop!)).toBe("poucos");

    // Dados nos dois lados, zero overlap real → nenhum
    // (Top ≥2 ativo com score 0 ainda pode ter C > 0; não conta como poucos)
    const semOverlap = calcularCompatibilidade(
      perfil({ top_bandas: ["Slayer", "Metallica"] }),
      perfil({ top_bandas: ["ABBA", "Queen"] })
    );
    expect(semOverlap!.confianca_global).toBeGreaterThan(0);
    expect(estadoExibicaoCompatibilidade(semOverlap!)).toBe("nenhum");

    // Só tags genéricas: sem S_top → nenhum
    const soGenerico = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Metallica — Master of Puppets",
        ],
        top_albuns_slug: ["reign", "master"],
      }),
      perfil({
        top_albuns: [
          "Black Sabbath — Paranoid",
          "Deep Purple — Machine Head",
        ],
        top_albuns_slug: ["paranoid", "machine"],
      }),
      [
        {
          slug: "reign",
          banda: "Slayer",
          album: "Reign in Blood",
          generos: ["Metal", "Rock"],
        },
        {
          slug: "master",
          banda: "Metallica",
          album: "Master of Puppets",
          generos: ["Metal", "Rock"],
        },
        {
          slug: "paranoid",
          banda: "Black Sabbath",
          album: "Paranoid",
          generos: ["Metal", "Rock"],
        },
        {
          slug: "machine",
          banda: "Deep Purple",
          album: "Machine Head",
          generos: ["Metal", "Rock"],
        },
      ]
    );
    expect(soGenerico?.tem_afinidade_top).toBe(false);
    expect(estadoExibicaoCompatibilidade(soGenerico!)).toBe("nenhum");

    // Estilo específico (Thrash), álbum/banda diferentes → S_top > 0, sem
    // contagem de banda/álbum → ainda “poucos” (afinidade de Top)
    const soEstilo = calcularCompatibilidade(
      perfil({
        top_albuns: [
          "Slayer — Reign in Blood",
          "Anthrax — Among the Living",
        ],
        top_albuns_slug: ["reign", "among"],
      }),
      perfil({
        top_albuns: [
          "Metallica — Master of Puppets",
          "Megadeth — Rust in Peace",
        ],
        top_albuns_slug: ["master", "rust"],
      }),
      [
        {
          slug: "reign",
          banda: "Slayer",
          album: "Reign in Blood",
          generos: ["Thrash"],
        },
        {
          slug: "among",
          banda: "Anthrax",
          album: "Among the Living",
          generos: ["Thrash"],
        },
        {
          slug: "master",
          banda: "Metallica",
          album: "Master of Puppets",
          generos: ["Thrash"],
        },
        {
          slug: "rust",
          banda: "Megadeth",
          album: "Rust in Peace",
          generos: ["Thrash"],
        },
      ]
    );
    expect(soEstilo?.bandas_em_comum).toBe(0);
    expect(soEstilo?.albuns_em_comum).toBe(0);
    expect(soEstilo?.tem_afinidade_top).toBe(true);
    expect(soEstilo?.evidencia_suficiente).toBe(false);
    expect(estadoExibicaoCompatibilidade(soEstilo!)).toBe("poucos");

    // Intencional: Top só por estilo + outro pilar → C ≥ 0,3 e % aparece,
    // com S_top puxado pelo 0,25 de estilo (sem item/banda/faixa de Top).
    const catalogoEstilo = [
      {
        slug: "reign",
        banda: "Slayer",
        album: "Reign in Blood",
        generos: ["Thrash"],
      },
      {
        slug: "among",
        banda: "Anthrax",
        album: "Among the Living",
        generos: ["Thrash"],
      },
      {
        slug: "peace",
        banda: "Nuclear Assault",
        album: "Game Over",
        generos: ["Thrash"],
      },
      {
        slug: "eternal",
        banda: "Overkill",
        album: "The Years of Decay",
        generos: ["Thrash"],
      },
      {
        slug: "bonded",
        banda: "Exodus",
        album: "Bonded by Blood",
        generos: ["Thrash"],
      },
      {
        slug: "master",
        banda: "Metallica",
        album: "Master of Puppets",
        generos: ["Thrash"],
      },
      {
        slug: "rust",
        banda: "Megadeth",
        album: "Rust in Peace",
        generos: ["Thrash"],
      },
      {
        slug: "beneath",
        banda: "Testament",
        album: "The Legacy",
        generos: ["Thrash"],
      },
      {
        slug: "darkness",
        banda: "Kreator",
        album: "Pleasure to Kill",
        generos: ["Thrash"],
      },
      {
        slug: "scream",
        banda: "Death Angel",
        album: "The Ultra-Violence",
        generos: ["Thrash"],
      },
    ];
    const topsEstiloA = {
      top_albuns: [
        "Slayer — Reign in Blood",
        "Anthrax — Among the Living",
        "Nuclear Assault — Game Over",
        "Overkill — The Years of Decay",
        "Exodus — Bonded by Blood",
      ],
      top_albuns_slug: ["reign", "among", "peace", "eternal", "bonded"],
    };
    const topsEstiloB = {
      top_albuns: [
        "Metallica — Master of Puppets",
        "Megadeth — Rust in Peace",
        "Testament — The Legacy",
        "Kreator — Pleasure to Kill",
        "Death Angel — The Ultra-Violence",
      ],
      top_albuns_slug: ["master", "rust", "beneath", "darkness", "scream"],
    };

    // 8 notas idênticas: o anel mostra as notas (e álbuns/bandas delas);
    // o Top por estilo ainda baixa o % vs notas sozinhas.
    const notasOito = Array.from({ length: 8 }, (_, i) =>
      album(`n${i}`, "Band", `Nota ${i}`, 9)
    );
    const soNotas = calcularCompatibilidade(
      perfil({ albuns: notasOito }),
      perfil({ albuns: notasOito })
    );
    const estiloMaisNotas = calcularCompatibilidade(
      perfil({ albuns: notasOito, ...topsEstiloA }),
      perfil({ albuns: notasOito, ...topsEstiloB }),
      catalogoEstilo
    );
    expect(estiloMaisNotas?.notas_em_comum).toBe(8);
    expect(estiloMaisNotas?.tem_afinidade_top).toBe(true);
    expect(estiloMaisNotas?.pilares_ativos).toEqual(
      expect.arrayContaining(["notas", "top"])
    );
    expect(estiloMaisNotas?.evidencia_suficiente).toBe(true);
    expect(estadoExibicaoCompatibilidade(estiloMaisNotas!)).toBe(
      "suficiente"
    );
    expect(estiloMaisNotas!.percentual).toBeLessThan(soNotas!.percentual);
    expect(estiloMaisNotas!.percentual).toBeGreaterThan(0);

    // Top 5 estilo + 6 batalhas: longe da fronteira
    // (C = 0,3·5/7 + 0,2·6/8 ≈ 0,364). Zero banda/álbum/música no anel.
    const votosSeis = Array.from({ length: 6 }, (_, i) => `c${i}|x`);
    const estiloMaisBatalha = calcularCompatibilidade(
      perfil({ ...topsEstiloA, votos_batalha: votosSeis }),
      perfil({ ...topsEstiloB, votos_batalha: votosSeis }),
      catalogoEstilo
    );
    expect(estiloMaisBatalha?.bandas_em_comum).toBe(0);
    expect(estiloMaisBatalha?.albuns_em_comum).toBe(0);
    expect(estiloMaisBatalha?.musicas_em_comum).toBe(0);
    expect(estiloMaisBatalha?.notas_em_comum).toBe(0);
    expect(estiloMaisBatalha?.votos_batalha_em_comum).toBe(6);
    expect(estiloMaisBatalha?.tem_afinidade_top).toBe(true);
    expect(estiloMaisBatalha?.confianca_global).toBeCloseTo(
      0.3 * (5 / 7) + 0.2 * (6 / 8),
      4
    );
    expect(estiloMaisBatalha?.evidencia_suficiente).toBe(true);
    expect(estadoExibicaoCompatibilidade(estiloMaisBatalha!)).toBe(
      "suficiente"
    );
    expect(estiloMaisBatalha!.percentual).toBeGreaterThan(0);
    expect(estiloMaisBatalha!.percentual).toBeLessThan(100);

    // Fronteira exata C = 0,15 + 0,15 (Top n=2 + 6 batalhas): epsilon
    // garante evidencia_suficiente mesmo se o float cair um ULP abaixo.
    const fronteira = calcularCompatibilidade(
      perfil({
        top_albuns: topsEstiloA.top_albuns.slice(0, 2),
        top_albuns_slug: topsEstiloA.top_albuns_slug.slice(0, 2),
        votos_batalha: votosSeis,
      }),
      perfil({
        top_albuns: topsEstiloB.top_albuns.slice(0, 2),
        top_albuns_slug: topsEstiloB.top_albuns_slug.slice(0, 2),
        votos_batalha: votosSeis,
      }),
      catalogoEstilo
    );
    expect(fronteira?.confianca_global).toBeCloseTo(0.3, 10);
    expect(
      (fronteira?.confianca_global ?? 0) + EPS_CONFIANCA
    ).toBeGreaterThanOrEqual(MIN_CONFIANCA_GLOBAL);
    expect(fronteira?.evidencia_suficiente).toBe(true);
  });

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
