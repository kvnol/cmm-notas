import { describe, expect, it } from "vitest";
import {
  montarPoolOnboarding,
  type AlbumOnboardingInput,
} from "@/lib/onboarding-pool";

function al(
  partial: Partial<AlbumOnboardingInput> &
    Pick<AlbumOnboardingInput, "id" | "slug" | "qtd_votos">
): AlbumOnboardingInput {
  return {
    banda: "Banda",
    album: "Álbum",
    capa_url: "https://x/c.jpg",
    nota_podcast: 8,
    media_padrinhos: 8,
    episodio: 100,
    ...partial,
  };
}

describe("montarPoolOnboarding", () => {
  it("exclui votados e prefere popularidade", () => {
    const albuns = [
      al({ id: "1", slug: "hit", qtd_votos: 50 }),
      al({ id: "2", slug: "meio", qtd_votos: 12 }),
      al({ id: "3", slug: "novo", qtd_votos: 1, episodio: 999 }),
      al({ id: "4", slug: "votado", qtd_votos: 40 }),
    ];
    const pool = montarPoolOnboarding({
      albuns,
      excluirIds: new Set(["4"]),
      limite: 10,
    });
    expect(pool.map((p) => p.slug)).not.toContain("votado");
    expect(pool[0]?.slug).toBe("hit");
    expect(pool.some((p) => p.motivo_pool === "popular")).toBe(true);
  });

  it("ignora sem capa ou sem nota podcast", () => {
    const pool = montarPoolOnboarding({
      albuns: [
        al({ id: "1", slug: "ok", qtd_votos: 10 }),
        al({
          id: "2",
          slug: "sem-capa",
          qtd_votos: 99,
          capa_url: null,
        }),
        al({
          id: "3",
          slug: "sem-pod",
          qtd_votos: 99,
          nota_podcast: null,
        }),
      ],
      excluirIds: new Set(),
    });
    expect(pool.map((p) => p.slug)).toEqual(["ok"]);
  });
});
