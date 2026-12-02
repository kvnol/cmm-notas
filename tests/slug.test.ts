import { describe, expect, it } from "vitest";
import { gerarSlug, slugComEpisodio } from "@/lib/slug";

describe("gerarSlug", () => {
  it("remove acentos e baixa", () => {
    expect(gerarSlug("Titãs", "Cabeça Dinossauro")).toBe(
      "titas-cabeca-dinossauro"
    );
  });

  it("colapsa espaços e pontuação", () => {
    expect(gerarSlug("AC/DC", "Back in Black")).toBe("ac-dc-back-in-black");
  });

  it("slugComEpisodio acrescenta episódio", () => {
    expect(slugComEpisodio("metallica-master-of-puppets", 42)).toBe(
      "metallica-master-of-puppets-ep42"
    );
  });
});
