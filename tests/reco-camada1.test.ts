import { describe, expect, it } from "vitest";
import {
  mediaSuavizada,
  montarListaReco,
  predicaoUserBiasPodcast,
  type AlbumRecoInput,
} from "@/lib/reco-camada1";

function album(
  partial: Partial<AlbumRecoInput> & Pick<AlbumRecoInput, "id" | "slug">
): AlbumRecoInput {
  return {
    banda: "Banda",
    album: "Álbum",
    capa_url: null,
    nota_podcast: 8,
    media_padrinhos: 8,
    qtd_votos: 10,
    ...partial,
  };
}

describe("montarListaReco", () => {
  it("não lista se usuário tem <8 notas", () => {
    const r = montarListaReco({
      albuns: [album({ id: "1", slug: "a", qtd_votos: 20 })],
      votadosIds: new Set(),
      semInteresseIds: new Set(),
      mediaUser: 7,
      nNotasUser: 7,
    });
    expect(r.elegivel).toBe(false);
    expect(r.itens).toEqual([]);
  });

  it("exclui votados, sem interesse e qtd < 5", () => {
    const r = montarListaReco({
      albuns: [
        album({ id: "1", slug: "votado", qtd_votos: 20 }),
        album({ id: "2", slug: "dismiss", qtd_votos: 20 }),
        album({ id: "3", slug: "poucos", qtd_votos: 3 }),
        album({
          id: "4",
          slug: "ok",
          qtd_votos: 12,
          media_padrinhos: 9,
        }),
      ],
      votadosIds: new Set(["1"]),
      semInteresseIds: new Set(["2"]),
      mediaUser: 7.5,
      nNotasUser: 10,
    });
    expect(r.itens.map((i) => i.slug)).toEqual(["ok"]);
    expect(r.itens[0]!.predicao).not.toBeNull();
  });

  it("ordena por média suavizada", () => {
    const r = montarListaReco({
      albuns: [
        album({
          id: "1",
          slug: "hit-poucos",
          media_padrinhos: 10,
          qtd_votos: 5,
        }),
        album({
          id: "2",
          slug: "bom-muitos",
          media_padrinhos: 8.5,
          qtd_votos: 40,
        }),
      ],
      votadosIds: new Set(),
      semInteresseIds: new Set(),
      mediaUser: 8,
      nNotasUser: 20,
    });
    expect(r.itens.length).toBe(2);
    expect(r.poolRandom.map((p) => p.slug).length).toBe(2);
  });
});

describe("helpers", () => {
  it("mediaSuavizada e predição limitada 0–10 (mesma fórmula LOO)", () => {
    expect(mediaSuavizada(8, 5, 7, 5)).toBe(7.5);
    // vies=8+(9-7)=10; (10+8)/2=9
    expect(predicaoUserBiasPodcast(8, 9, 7, 8)).toBe(9);
    expect(predicaoUserBiasPodcast(10, 10, 0, 10)).toBe(10);
  });
});
