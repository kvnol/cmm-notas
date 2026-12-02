import { describe, expect, it } from "vitest";
import { normalizarParaMatch, similaridade } from "@/lib/capas";
import { aliasBanda } from "@/lib/aliases";

describe("matching de capas", () => {
  it("normaliza remastered e pontuação", () => {
    expect(normalizarParaMatch("Black Album (Remastered)")).toBe(
      "black album"
    );
  });

  it("similaridade alta para títulos próximos", () => {
    expect(
      similaridade("Master of Puppets", "Master Of Puppets (Remastered)")
    ).toBeGreaterThan(0.8);
  });

  it("similaridade baixa para álbuns diferentes", () => {
    expect(similaridade("Ride the Lightning", "Load")).toBeLessThan(0.3);
  });

  it("alias Beatles", () => {
    expect(aliasBanda("Beatles")).toBe("The Beatles");
  });
});
