import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  RANKING_CACHE_KEY,
  RANKING_CACHE_VERSAO,
  RANKING_FILTROS_KEY,
  anoInicialRanking,
  fonteInicialRanking,
  generoInicialRanking,
  gravarFiltroRanking,
  gravarRankingCache,
  lerFiltroRanking,
  lerRankingCache,
  limparRankingCache,
  urlAlteraRanking,
} from "@/lib/ranking-cliente";
import type { AlbumRanking, RankingPadrinhos } from "@/lib/ranking";

const PADRINHOS: RankingPadrinhos = {
  mais_notas: [],
  maiores_medias: [],
  menores_medias: [],
};

const ALBUM: AlbumRanking = {
  id: "1",
  slug: "ride-the-lightning",
  banda: "Metallica",
  album: "Ride the Lightning",
  episodio: 1,
  capa_url: null,
  nota_podcast: 10,
  media_padrinhos: 9.5,
  qtd_votos: 4,
  ano: 1984,
  genero: "Thrash Metal",
  generos: ["Thrash Metal"],
};

function criarStorage(): Storage {
  const mapa = new Map<string, string>();
  return {
    get length() {
      return mapa.size;
    },
    clear() {
      mapa.clear();
    },
    getItem(key: string) {
      return mapa.has(key) ? mapa.get(key)! : null;
    },
    key(index: number) {
      return [...mapa.keys()][index] ?? null;
    },
    removeItem(key: string) {
      mapa.delete(key);
    },
    setItem(key: string, value: string) {
      mapa.set(key, value);
    },
  };
}

describe("urlAlteraRanking", () => {
  it("reconhece voto de álbum", () => {
    expect(urlAlteraRanking("/api/albuns/ride-the-lightning/voto")).toBe(true);
    expect(
      urlAlteraRanking("https://cmm.example/api/albuns/foo/voto")
    ).toBe(true);
  });

  it("ignora outras mutações", () => {
    expect(urlAlteraRanking("/api/albuns/foo/comentarios")).toBe(false);
    expect(urlAlteraRanking("/api/me/perfil")).toBe(false);
  });
});

describe("cache local do ranking", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: criarStorage(),
      configurable: true,
    });
  });

  afterEach(() => {
    // @ts-expect-error limpa o stub do browser
    delete globalThis.localStorage;
  });

  it("grava e lê o payload", () => {
    gravarRankingCache({
      albuns: [ALBUM],
      padrinhos: PADRINHOS,
      gerado_em: "2026-12-19T00:00:00.000Z",
    });
    const lido = lerRankingCache();
    expect(lido?.v).toBe(RANKING_CACHE_VERSAO);
    expect(lido?.albuns[0]?.slug).toBe("ride-the-lightning");
    expect(lido?.gerado_em).toBe("2026-12-19T00:00:00.000Z");
  });

  it("ignora payload vazio ou de versão antiga", () => {
    localStorage.setItem(
      RANKING_CACHE_KEY,
      JSON.stringify({ v: 0, albuns: [ALBUM], padrinhos: PADRINHOS })
    );
    expect(lerRankingCache()).toBeNull();
    localStorage.removeItem(RANKING_CACHE_KEY);
    gravarRankingCache({ albuns: [], padrinhos: PADRINHOS });
    expect(localStorage.getItem(RANKING_CACHE_KEY)).toBeNull();
  });

  it("limpa o payload e mantém os filtros", async () => {
    gravarRankingCache({ albuns: [ALBUM], padrinhos: PADRINHOS });
    gravarFiltroRanking("Álbuns por ano", { fonte: "padrinhos", ano: 1986 });
    await limparRankingCache();
    expect(lerRankingCache()).toBeNull();
    expect(lerFiltroRanking("Álbuns por ano")).toEqual({
      fonte: "padrinhos",
      ano: 1986,
    });
  });

  it("restaura fonte, ano e gênero salvos", () => {
    gravarFiltroRanking("Nota 10", { fonte: "padrinhos" });
    gravarFiltroRanking("Álbuns por ano", { ano: 1991, fonte: "podcast" });
    gravarFiltroRanking("Álbuns por gênero", { genero: "Thrash Metal" });
    expect(fonteInicialRanking("Nota 10")).toBe("padrinhos");
    expect(fonteInicialRanking("Nota 10", "podcast")).toBe("podcast");
    expect(anoInicialRanking("Álbuns por ano", null)).toBe(1991);
    expect(anoInicialRanking("Álbuns por ano", 1984)).toBe(1984);
    expect(generoInicialRanking("Álbuns por gênero", null)).toBe("Thrash Metal");
    expect(localStorage.getItem(RANKING_FILTROS_KEY)).toContain("1991");
  });
});
