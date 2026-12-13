import { describe, expect, it } from "vitest";
import {
  acharAlbumCatalogo,
  fotoValida,
  iniciaisNome,
  lerRedes,
  limparTopLista,
  mediaDasNotas,
  ordenarAlbunsNota,
  nicknameValido,
  normalizarNickname,
  normalizarLink,
  perfilHref,
  partirRotuloMusical,
  prepararRedes,
} from "@/lib/padrinhos-perfil-shared";
import { sugestoesDeezer } from "@/lib/deezer-busca";
import { perfilCompletoSchema } from "@/lib/validators";

describe("perfil dos padrinhos", () => {
  it("limpa top 5 e corta em 5 itens", () => {
    expect(limparTopLista(["  Iron Maiden  ", "", 1, "Slayer"])).toEqual([
      "Iron Maiden",
      "Slayer",
    ]);
    expect(limparTopLista(Array.from({ length: 8 }, (_, i) => `B${i}`))).toHaveLength(
      5
    );
  });

  it("normaliza links e rejeita javascript:", () => {
    expect(normalizarLink("crazymetalmind.com")).toMatch(
      /^https:\/\/crazymetalmind\.com\/?$/
    );
    expect(normalizarLink("https://instagram.com/cmm")).toBe(
      "https://instagram.com/cmm"
    );
    expect(normalizarLink("javascript:alert(1)")).toBeNull();
    expect(
      lerRedes([
        { titulo: " Instagram ", url: "instagram.com/cmm" },
        { titulo: "", url: "https://x.com/cmm" },
      ])
    ).toEqual([{ titulo: "Instagram", url: "https://instagram.com/cmm" }]);
    expect(lerRedes({ instagram: "  ", twitter: "@x" })).toEqual([
      { titulo: "X / Twitter", url: "https://x.com/x" },
    ]);
  });

  it("prepara a lista de links e recusa item incompleto", () => {
    expect(
      prepararRedes([
        { titulo: "Site", url: "crazymetalmind.com" },
        { titulo: "", url: "" },
      ])
    ).toEqual({
      redes: [{ titulo: "Site", url: "https://crazymetalmind.com/" }],
    });
    expect(prepararRedes([{ titulo: "Blog", url: "" }])).toEqual({
      erro: "Informe o link de “Blog”.",
    });
    expect(
      prepararRedes([{ titulo: "Blog", url: "javascript:alert(1)" }])
    ).toMatchObject({ erro: expect.stringContaining("Link inválido") });
  });

  it("aceita foto data URL e rejeita tipo inválido", () => {
    const jpeg = "data:image/jpeg;base64,/9j/aaaa";
    expect(fotoValida(jpeg)).toBe(jpeg);
    expect(fotoValida(null)).toBeNull();
    expect(fotoValida("data:text/html;base64,aaaa")).toBe(false);
  });

  it("iniciais do nome", () => {
    expect(iniciaisNome("Ana")).toBe("AN");
    expect(iniciaisNome("Ana Souza")).toBe("AS");
  });

  it("monta rótulos do Deezer para banda, álbum e música", () => {
    expect(
      sugestoesDeezer("banda", {
        data: [
          { id: 1, name: "Iron Maiden", picture_small: "https://cdn.example/iron.jpg" },
          { id: 2, name: "Iron Maiden" },
        ],
      })
    ).toEqual([
      {
        id: "banda-1",
        rotulo: "Iron Maiden",
        detalhe: null,
        imagem: "https://cdn.example/iron.jpg",
      },
    ]);
    expect(
      sugestoesDeezer("album", {
        data: [
          {
            id: 9,
            title: "The Number of the Beast",
            artist: { name: "Iron Maiden" },
            cover_small: "https://cdn.example/beast.jpg",
          },
        ],
      })[0]?.rotulo
    ).toBe("Iron Maiden — The Number of the Beast");
    expect(
      sugestoesDeezer("musica", {
        data: [
          {
            id: 3,
            title: "Hallowed Be Thy Name",
            artist: { name: "Iron Maiden" },
            album: { title: "The Number of the Beast" },
          },
        ],
      })[0]
    ).toMatchObject({
      rotulo: "Iron Maiden — Hallowed Be Thy Name",
      detalhe: "The Number of the Beast",
    });
    expect(
      sugestoesDeezer(
        "banda",
        {
          data: [
            { id: 1, name: "Iron Maiden" },
            { id: 2, name: "Metallica" },
            { id: 3, name: "Iron Savior" },
          ],
        },
        "iron maiden"
      ).map((item) => item.rotulo)
    ).toEqual(["Iron Maiden"]);
  });

  it("ordena álbuns do perfil por nota ou recência", () => {
    const albuns = [
      {
        slug: "a",
        banda: "A",
        album: "Um",
        capa_url: null,
        nota: 7,
        atualizado_em: "2026-01-02T00:00:00Z",
      },
      {
        slug: "b",
        banda: "B",
        album: "Dois",
        capa_url: null,
        nota: 9.5,
        atualizado_em: "2026-01-01T00:00:00Z",
      },
      {
        slug: "c",
        banda: "C",
        album: "Tres",
        capa_url: null,
        nota: 9.5,
        atualizado_em: "2026-01-03T00:00:00Z",
      },
    ];
    expect(ordenarAlbunsNota(albuns, "recentes").map((a) => a.slug)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(ordenarAlbunsNota(albuns, "nota_desc").map((a) => a.slug)).toEqual([
      "c",
      "b",
      "a",
    ]);
    expect(ordenarAlbunsNota(albuns, "nota_asc").map((a) => a.slug)).toEqual([
      "a",
      "c",
      "b",
    ]);
  });

  it("calcula a média das notas com uma casa decimal", () => {
    expect(mediaDasNotas([])).toBeNull();
    expect(mediaDasNotas([10, 8.5, 7])).toBe(8.5);
    expect(mediaDasNotas([10, 9])).toBe(9.5);
  });

  it("liga álbum do perfil ao review da planilha quando existir", () => {
    const catalogo = [
      {
        slug: "pink-floyd-the-wall",
        banda: "Pink Floyd",
        album: "The Wall",
      },
      {
        slug: "queen-flash-gordon",
        banda: "Queen",
        album: "Flash Gordon",
      },
    ];
    expect(partirRotuloMusical("Pink Floyd — The Wall")).toEqual({
      artista: "Pink Floyd",
      titulo: "The Wall",
    });
    expect(
      acharAlbumCatalogo("Pink Floyd — The Wall (2011 Remaster)", catalogo)?.slug
    ).toBe("pink-floyd-the-wall");
    expect(
      acharAlbumCatalogo("Iron Maiden — The Number of the Beast", catalogo)
    ).toBeNull();
  });

  it("normaliza nickname e monta a URL pública", () => {
    expect(normalizarNickname("  Kevin Oliveira ")).toBe("kevin-oliveira");
    expect(normalizarNickname("João_CMM")).toBe("joao_cmm");
    expect(nicknameValido("kevin-oliveira")).toBe(true);
    expect(nicknameValido("ab")).toBe(false);
    expect(nicknameValido("kevin oliveira")).toBe(false);
    expect(
      nicknameValido("5d68b9bf-7fe5-4173-9dac-d608cb1c9fba")
    ).toBe(false);
    expect(perfilHref("abc", "kevin")).toBe("/padrinho/kevin");
    expect(perfilHref("abc", null)).toBe("/padrinho/abc");
  });

  it("valida payload do perfil", () => {
    const ok = perfilCompletoSchema.safeParse({
      nome: "Kvnol",
      redes: [{ titulo: "Instagram", url: "https://instagram.com/cmm" }],
      top_bandas: ["Iron Maiden"],
    });
    expect(ok.success).toBe(true);
    const curto = perfilCompletoSchema.safeParse({ nome: "A" });
    expect(curto.success).toBe(false);
  });
});
