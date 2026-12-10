import { describe, expect, it } from "vitest";
import { escolherAlbumAleatorio } from "@/lib/album-aleatorio";

const albuns = [
  { id: "a", slug: "iron-maiden" },
  { id: "b", slug: "metallica" },
  { id: "c", slug: "slayer" },
];

describe("escolherAlbumAleatorio", () => {
  it("sorteia só entre álbuns ainda sem nota", () => {
    const escolhido = escolherAlbumAleatorio(
      albuns,
      new Set(["a", "c"]),
      { random: () => 0 }
    );
    expect(escolhido?.id).toBe("b");
  });

  it("não devolve álbum já avaliado", () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const escolhido = escolherAlbumAleatorio(albuns, new Set(["b"]), {
        random: () => i / 20,
      });
      expect(escolhido).not.toBeNull();
      expect(escolhido?.id).not.toBe("b");
      if (escolhido) vistos.add(escolhido.id);
    }
    expect(vistos.has("a")).toBe(true);
    expect(vistos.has("c")).toBe(true);
  });

  it("retorna null quando todos já foram avaliados", () => {
    expect(
      escolherAlbumAleatorio(albuns, new Set(["a", "b", "c"]))
    ).toBeNull();
  });

  it("evita repetir o álbum atual quando há outro pendente", () => {
    const escolhido = escolherAlbumAleatorio(albuns, new Set(["c"]), {
      excetoSlug: "iron-maiden",
      random: () => 0,
    });
    expect(escolhido?.slug).toBe("metallica");
  });

  it("mantém o álbum atual se ele for o único ainda sem nota", () => {
    const escolhido = escolherAlbumAleatorio(albuns, new Set(["b", "c"]), {
      excetoSlug: "iron-maiden",
      random: () => 0.9,
    });
    expect(escolhido?.slug).toBe("iron-maiden");
  });
});
