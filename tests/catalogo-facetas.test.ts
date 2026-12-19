import { describe, expect, it } from "vitest";
import {
  montarFacetasCatalogo,
  opcoesComAtual,
  tituloCatalogo,
} from "@/lib/catalogo-facetas";

describe("tituloCatalogo", () => {
  it("usa Catálogo sem filtro", () => {
    expect(tituloCatalogo({})).toBe("Catálogo");
  });

  it("nomeia banda, gênero e ano", () => {
    expect(tituloCatalogo({ banda: "Iron Maiden" })).toBe(
      "Catálogo de Iron Maiden"
    );
    expect(tituloCatalogo({ genero: "Classic Rock" })).toBe(
      "Catálogo de Classic Rock"
    );
    expect(tituloCatalogo({ ano: "1986" })).toBe("Catálogo de 1986");
  });

  it("combina filtros e busca", () => {
    expect(
      tituloCatalogo({
        banda: "Iron Maiden",
        genero: "Heavy Metal",
        ano: "1982",
      })
    ).toBe("Catálogo de Iron Maiden · Heavy Metal · 1982");
    expect(tituloCatalogo({ busca: "toxicity" })).toBe(
      "Catálogo · “toxicity”"
    );
    expect(
      tituloCatalogo({ banda: "Iron Maiden", busca: "beast" })
    ).toBe("Catálogo de Iron Maiden · “beast”");
  });
});

describe("montarFacetasCatalogo", () => {
  it("lista valores únicos ordenados", () => {
    expect(
      montarFacetasCatalogo([
        {
          banda: " Iron Maiden ",
          ano: 1982,
          genero: "Heavy Metal",
          generos: ["Heavy Metal", "NWOBHM"],
        },
        {
          banda: "AC/DC",
          ano: 1980,
          genero: "Hard Rock",
          generos: ["Hard Rock"],
        },
        {
          banda: "Iron Maiden",
          ano: 1986,
          genero: null,
          generos: ["Heavy Metal"],
        },
      ])
    ).toEqual({
      bandas: ["AC/DC", "Iron Maiden"],
      generos: ["Hard Rock", "Heavy Metal", "NWOBHM"],
      anos: [1986, 1982, 1980],
    });
  });
});

describe("opcoesComAtual", () => {
  it("inclui valor antigo que não está mais na lista", () => {
    expect(opcoesComAtual(["Iron Maiden"], "iron")).toEqual([
      "iron",
      "Iron Maiden",
    ]);
    expect(opcoesComAtual(["Iron Maiden"], "Iron Maiden")).toEqual([
      "Iron Maiden",
    ]);
  });
});
