import { describe, expect, it } from "vitest";
import {
  extrairGenerosMusicBrainz,
  formatarGeneroMusicBrainz,
} from "@/lib/musicbrainz";

describe("musicbrainz generos", () => {
  it("formata nomes em Title Case", () => {
    expect(formatarGeneroMusicBrainz("thrash metal")).toBe("Thrash Metal");
    expect(formatarGeneroMusicBrainz("death-doom")).toBe("Death-Doom");
  });

  it("prioriza genres oficiais e depois tags por count", () => {
    const generos = extrairGenerosMusicBrainz({
      genres: [
        { name: "thrash metal", count: 5 },
        { name: "speed metal", count: 2 },
      ],
      tags: [
        { name: "seen live", count: 99 },
        { name: "heavy metal", count: 8 },
        { name: "thrash metal", count: 12 },
        { name: "1986", count: 3 },
        { name: "crossover thrash", count: 1 },
      ],
    });

    expect(generos[0]).toBe("Thrash Metal");
    expect(generos[1]).toBe("Speed Metal");
    expect(generos).toContain("Heavy Metal");
    expect(generos).toContain("Crossover Thrash");
    expect(generos).not.toContain("Seen Live");
    expect(generos.some((g) => g === "1986")).toBe(false);
  });
});
