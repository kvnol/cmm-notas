import { describe, expect, it } from "vitest";
import {
  anoDeReleaseDate,
  escolherAnoMaisAntigo,
  mesclarGeneros,
} from "@/lib/enrichment";
import {
  qualificaMediaBaixa,
  qualificaNota10,
  qualificaQuase10,
  montarRanking,
  montarRankingPadrinhos,
  montarRankingSeguidores,
  type AlbumRanking,
} from "@/lib/ranking";

describe("ano mais antigo (anti-remaster)", () => {
  it("parseia release_date", () => {
    expect(anoDeReleaseDate("1986-03-03")).toBe(1986);
    expect(anoDeReleaseDate("2017-01-01")).toBe(2017);
    expect(anoDeReleaseDate(null)).toBeNull();
  });

  it("escolhe o lançamento original entre remasters", () => {
    expect(escolherAnoMaisAntigo([2017, 1986, 2006, null])).toBe(1986);
    expect(escolherAnoMaisAntigo([null, undefined])).toBeNull();
  });

  it("mescla até 10 gêneros únicos", () => {
    expect(
      mesclarGeneros([
        ["Metal", "Rock"],
        ["metal", "Thrash Metal", "Rock"],
        ["Punk"],
      ])
    ).toEqual(["Metal", "Rock", "Thrash Metal", "Punk"]);
  });
});

describe("ranking filtros", () => {
  const base: AlbumRanking = {
    id: "1",
    slug: "x",
    banda: "Band",
    album: "Album",
    episodio: 1,
    capa_url: null,
    nota_podcast: 10,
    media_padrinhos: 9.2,
    qtd_votos: 3,
    ano: 1990,
    genero: "Metal",
    generos: ["Metal"],
  };

  it("nota 10 por fonte", () => {
    expect(qualificaNota10(base, "podcast")).toBe(true);
    expect(qualificaNota10(base, "padrinhos")).toBe(false);
    expect(qualificaNota10(base, "ambos")).toBe(true);
  });

  it("quase 10 só com 9,9 e médias baixas", () => {
    expect(qualificaQuase10(base, "padrinhos")).toBe(false);
    expect(
      qualificaQuase10({ ...base, media_padrinhos: 9.9 }, "padrinhos")
    ).toBe(true);
    expect(
      qualificaQuase10({ ...base, nota_podcast: 9.5 }, "podcast")
    ).toBe(false);
    expect(
      qualificaMediaBaixa({ ...base, nota_podcast: 3.5 }, "podcast")
    ).toBe(true);
    expect(
      qualificaMediaBaixa({ ...base, nota_podcast: 4.0 }, "podcast")
    ).toBe(false);
  });

  it("agrega bandas/gêneros/anos", () => {
    const r = montarRanking(
      [
        base,
        {
          ...base,
          id: "2",
          banda: "Band",
          genero: "Metal",
          generos: ["Metal", "Thrash Metal"],
          ano: 1990,
        },
        {
          ...base,
          id: "3",
          banda: "Outra",
          genero: "Rock",
          generos: ["Rock"],
          ano: 2000,
        },
      ],
      "podcast"
    );
    expect(r.bandas[0]).toEqual({ chave: "Band", qtd: 2 });
    expect(r.generos.find((g) => g.chave === "Metal")?.qtd).toBe(2);
    expect(r.generos.find((g) => g.chave === "Thrash Metal")?.qtd).toBe(1);
    expect(r.anos.find((a) => a.chave === "1990")?.qtd).toBe(2);
  });

  it("ranking de padrinhos por qtd e média", () => {
    const r = montarRankingPadrinhos([
      { padrinho_id: "a", nome: "Ana", nota: 9 },
      { padrinho_id: "a", nome: "Ana", nota: 8 },
      { padrinho_id: "a", nome: "Ana", nota: 7 },
      { padrinho_id: "b", nome: "Beto", nota: 5 },
      { padrinho_id: "b", nome: "Beto", nota: 4 },
      { padrinho_id: "c", nome: "Caio", nota: 10 },
    ]);
    expect(r.mais_notas[0]).toMatchObject({ nome: "Ana", qtd: 3 });
    expect(r.maiores_medias.map((p) => p.nome)).toEqual(["Caio", "Ana"]);
    expect(r.menores_medias.map((p) => p.nome)).toEqual(["Beto"]);
    expect(r.maiores_medias[1]?.media).toBe(8);
    expect(r.mais_seguidores).toEqual([]);
  });

  it("ranking de padrinhos por seguidores", () => {
    const r = montarRankingSeguidores([
      { seguido_id: "a", nome: "Ana" },
      { seguido_id: "a", nome: "Ana" },
      { seguido_id: "a", nome: "Ana" },
      { seguido_id: "b", nome: "Beto" },
      { seguido_id: "c", nome: "Caio", nickname: "caio" },
      { seguido_id: "c", nome: "Caio", nickname: "caio" },
    ]);
    expect(r.map((p) => ({ nome: p.nome, qtd: p.qtd }))).toEqual([
      { nome: "Ana", qtd: 3 },
      { nome: "Caio", qtd: 2 },
      { nome: "Beto", qtd: 1 },
    ]);
    expect(r[1]?.nickname).toBe("caio");
  });
});
