import { describe, expect, it } from "vitest";
import {
  fotoValida,
  iniciaisNome,
  lerRedes,
  limparTopLista,
  normalizarLink,
  prepararRedes,
} from "@/lib/padrinhos-perfil-shared";
import { perfilCompletoSchema } from "@/lib/validators";

describe("perfil dos padrinhos", () => {
  it("limpa top 10 e corta em 10 itens", () => {
    expect(limparTopLista(["  Iron Maiden  ", "", 1, "Slayer"])).toEqual([
      "Iron Maiden",
      "Slayer",
    ]);
    expect(limparTopLista(Array.from({ length: 12 }, (_, i) => `B${i}`))).toHaveLength(
      10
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
