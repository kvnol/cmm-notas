import { describe, expect, it } from "vitest";
import { avaliarCompletudePerfil } from "@/lib/perfil-completude";

const tops = ["a", "b", "c", "d", "e"];

describe("avaliarCompletudePerfil", () => {
  it("0% sem nada opcional", () => {
    const c = avaliarCompletudePerfil({
      foto_url: null,
      nickname: null,
      redes: [],
      top_bandas: [],
      top_albuns: [],
      top_musicas: [],
    });
    expect(c.percentual).toBe(0);
    expect(c.completo).toBe(false);
    expect(c.faltando).toHaveLength(6);
  });

  it("conta foto, nickname e rede", () => {
    const c = avaliarCompletudePerfil({
      foto_url: "https://x/y.jpg",
      nickname: "ana",
      redes: [{ titulo: "IG", url: "https://instagram.com/a" }],
      top_bandas: [],
      top_albuns: [],
      top_musicas: [],
    });
    expect(c.preenchidos).toBe(3);
    expect(c.percentual).toBe(50);
  });

  it("100% com tops cheios", () => {
    const c = avaliarCompletudePerfil({
      foto_url: "x",
      nickname: "bob",
      redes: [{ titulo: "X", url: "https://x.com/b" }],
      top_bandas: tops,
      top_albuns: tops,
      top_musicas: tops,
    });
    expect(c.completo).toBe(true);
    expect(c.percentual).toBe(100);
  });

  it("top parcial não conta o bloco", () => {
    const c = avaliarCompletudePerfil({
      foto_url: null,
      nickname: null,
      redes: [],
      top_bandas: ["a", "b"],
      top_albuns: [],
      top_musicas: [],
    });
    expect(c.faltando).toContain("top_bandas");
  });
});
