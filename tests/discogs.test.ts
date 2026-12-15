import { describe, expect, it } from "vitest";
import {
  extrairGenerosDiscogs,
  partirTituloDiscogs,
} from "@/lib/discogs";

describe("discogs generos", () => {
  it("parte título Artist - Album", () => {
    expect(partirTituloDiscogs("Slayer - Reign in Blood")).toEqual({
      artist: "Slayer",
      album: "Reign in Blood",
    });
  });

  it("prioriza styles e depois genres", () => {
    expect(
      extrairGenerosDiscogs({
        genres: ["Rock", " thrash metal "],
        styles: ["Thrash", "Speed Metal", "Rock"],
      })
    ).toEqual(["Thrash", "Speed Metal", "Rock", "thrash metal"]);
  });
});
