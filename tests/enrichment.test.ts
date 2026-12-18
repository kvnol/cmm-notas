import { describe, expect, it } from "vitest";
import {
  anoDeReleaseDate,
  escolherAnoMaisAntigo,
  mesclarGeneros,
} from "@/lib/enrichment";
import {
  distanciaPodcastPadrinhos,
  listarAlbunsMelhoresMedias,
  listarBandasMelhoresMedias,
  listarMaiorDivergencia,
  listarMaisVotados,
  listarGenerosDisponiveis,
  listarTopMediaPadrinhos,
  MIN_NOTAS_MEDIA_PADRINHO,
  qualificaMediaBaixa,
  qualificaNota10,
  qualificaQuase10,
  montarRanking,
  montarRankingPadrinhos,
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

  it("ranking de padrinhos por qtd e média exige amostra mínima", () => {
    const poucas = montarRankingPadrinhos([
      { padrinho_id: "a", nome: "Ana", nota: 9 },
      { padrinho_id: "a", nome: "Ana", nota: 8 },
      { padrinho_id: "a", nome: "Ana", nota: 7 },
      { padrinho_id: "b", nome: "Beto", nota: 5 },
      { padrinho_id: "b", nome: "Beto", nota: 4 },
      { padrinho_id: "c", nome: "Caio", nota: 10 },
    ]);
    expect(poucas.mais_notas[0]).toMatchObject({ nome: "Ana", qtd: 3 });
    expect(poucas.maiores_medias).toEqual([]);
    expect(poucas.menores_medias).toEqual([]);

    const notasAna = Array.from({ length: MIN_NOTAS_MEDIA_PADRINHO }, () => ({
      padrinho_id: "a",
      nome: "Ana",
      nota: 8,
    }));
    const notasBeto = Array.from({ length: MIN_NOTAS_MEDIA_PADRINHO }, () => ({
      padrinho_id: "b",
      nome: "Beto",
      nota: 5,
    }));
    const notasCaio = [
      ...Array.from({ length: MIN_NOTAS_MEDIA_PADRINHO - 1 }, () => ({
        padrinho_id: "c",
        nome: "Caio",
        nota: 10,
      })),
      { padrinho_id: "c", nome: "Caio", nota: 10 },
    ];
    const r = montarRankingPadrinhos([...notasAna, ...notasBeto, ...notasCaio]);
    expect(r.maiores_medias.map((p) => p.nome)).toEqual(["Caio", "Ana"]);
    expect(r.menores_medias.map((p) => p.nome)).toEqual(["Beto"]);
    expect(r.maiores_medias[1]?.media).toBe(8);
  });

  it("top média, mais votados e divergência", () => {
    const albuns: AlbumRanking[] = [
      {
        ...base,
        id: "1",
        media_padrinhos: 9.5,
        qtd_votos: 6,
        nota_podcast: 9.0,
        episodio: 10,
      },
      {
        ...base,
        id: "2",
        media_padrinhos: 9.8,
        qtd_votos: 4,
        nota_podcast: 7.0,
        episodio: 20,
      },
      {
        ...base,
        id: "3",
        media_padrinhos: 6.0,
        qtd_votos: 12,
        nota_podcast: 9.5,
        episodio: 5,
      },
      {
        ...base,
        id: "4",
        media_padrinhos: null,
        qtd_votos: 0,
        nota_podcast: 8.0,
        episodio: 1,
      },
    ];

    expect(listarTopMediaPadrinhos(albuns).map((a) => a.id)).toEqual([
      "1",
      "3",
    ]);
    expect(listarMaisVotados(albuns).map((a) => a.id)).toEqual([
      "3",
      "1",
      "2",
    ]);
    expect(listarMaiorDivergencia(albuns).map((a) => a.id)).toEqual([
      "3",
      "1",
    ]);
    expect(distanciaPodcastPadrinhos(albuns[2]!)).toBe(3.5);
  });

  it("médias de álbuns e bandas com filtro por ano", () => {
    const albuns: AlbumRanking[] = [
      {
        ...base,
        id: "1",
        banda: "Slayer",
        album: "Reign",
        slug: "reign",
        ano: 1986,
        nota_podcast: 9.0,
        media_padrinhos: 9.5,
        qtd_votos: 10,
      },
      {
        ...base,
        id: "2",
        banda: "Slayer",
        album: "South",
        slug: "south",
        ano: 1990,
        nota_podcast: 8.0,
        media_padrinhos: 8.0,
        qtd_votos: 10,
      },
      {
        ...base,
        id: "3",
        banda: "Metallica",
        album: "Master",
        slug: "master",
        ano: 1986,
        nota_podcast: 10,
        media_padrinhos: 9.0,
        qtd_votos: 10,
      },
    ];

    expect(
      listarAlbunsMelhoresMedias(albuns, 1986, "padrinhos").map((a) => a.slug)
    ).toEqual(["reign", "master"]);
    expect(
      listarAlbunsMelhoresMedias(albuns, 1986, "podcast").map((a) => a.slug)
    ).toEqual(["master", "reign"]);
    // Padrinhos geral: Metallica 9.0 > Slayer (9.5*10+8.0*10)/20 = 8.75
    expect(
      listarBandasMelhoresMedias(albuns, null, "padrinhos").map((b) => b.chave)
    ).toEqual(["Metallica", "Slayer"]);
    // Em 1986: Slayer 9.5 > Metallica 9.0
    expect(
      listarBandasMelhoresMedias(albuns, 1986, "padrinhos").map((b) => b.chave)
    ).toEqual(["Slayer", "Metallica"]);
    expect(
      listarBandasMelhoresMedias(albuns, 1990, "padrinhos").map((b) => b.chave)
    ).toEqual(["Slayer"]);

    // Podcast: Metallica 10 > Slayer (9+8)/2 = 8.5
    expect(
      listarBandasMelhoresMedias(albuns, null, "podcast").map((b) => b.chave)
    ).toEqual(["Metallica", "Slayer"]);
    // Ambos: Metallica (10+9)/2 = 9.5 > Slayer ((9+9.5)/2*10 + (8+8)/2*10)/20 = 8.625
    expect(
      listarBandasMelhoresMedias(albuns, null, "ambos").map((b) => b.chave)
    ).toEqual(["Metallica", "Slayer"]);
    expect(
      listarBandasMelhoresMedias(albuns, null, "ambos")[0]?.media
    ).toBe(9.5);
  });

  it("médias de álbuns com filtro por gênero", () => {
    const albuns: AlbumRanking[] = [
      {
        ...base,
        id: "1",
        slug: "reign",
        genero: "Thrash",
        generos: ["Thrash"],
        media_padrinhos: 9.5,
        qtd_votos: 10,
        nota_podcast: 9,
      },
      {
        ...base,
        id: "2",
        slug: "master",
        genero: "Thrash",
        generos: ["Thrash", "Speed"],
        media_padrinhos: 9.0,
        qtd_votos: 10,
        nota_podcast: 10,
      },
      {
        ...base,
        id: "3",
        slug: "paranoid",
        genero: "Doom",
        generos: ["Doom"],
        media_padrinhos: 9.8,
        qtd_votos: 10,
        nota_podcast: 8,
      },
    ];

    expect(listarGenerosDisponiveis(albuns)).toEqual([
      "Doom",
      "Speed",
      "Thrash",
    ]);
    expect(
      listarAlbunsMelhoresMedias(albuns, null, "padrinhos", 1, "Thrash").map(
        (a) => a.slug
      )
    ).toEqual(["reign", "master"]);
    expect(
      listarAlbunsMelhoresMedias(albuns, null, "podcast", 1, "Thrash").map(
        (a) => a.slug
      )
    ).toEqual(["master", "reign"]);
  });
});
