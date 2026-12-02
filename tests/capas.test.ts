import { describe, expect, it } from "vitest";
import {
  artistaCompativel,
  escolherMelhor,
  normalizarParaMatch,
  similaridade,
} from "@/lib/capas";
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

  it("não trata substring curta como match forte de artista", () => {
    expect(similaridade("Black", "Black Sabbath")).toBeLessThan(0.55);
    expect(artistaCompativel("Black", "Black Sabbath")).toBe(false);
  });

  it("rejeita mesmo título de outro artista", () => {
    const escolhido = escolherMelhor(
      [
        {
          artist: "Outra Banda",
          title: "The Wall",
          url: "https://example.com/wrong.jpg",
          fonte: "deezer",
        },
        {
          artist: "Pink Floyd",
          title: "The Wall",
          url: "https://example.com/right.jpg",
          fonte: "deezer",
        },
      ],
      "Pink Floyd",
      "The Wall"
    );
    expect(escolhido?.url).toBe("https://example.com/right.jpg");
  });

  it("rejeita quando nenhum artista bate", () => {
    const escolhido = escolherMelhor(
      [
        {
          artist: "Random Act",
          title: "Greatest Hits",
          url: "https://example.com/wrong.jpg",
          fonte: "itunes",
        },
      ],
      "Iron Maiden",
      "Greatest Hits"
    );
    expect(escolhido).toBeNull();
  });

  it("alias Beatles", () => {
    expect(aliasBanda("Beatles")).toBe("The Beatles");
  });
});
