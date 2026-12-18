import { describe, expect, it } from "vitest";
import {
  baselineRankingDeHref,
  formatarLegendaPosicoes,
  hrefNotificacaoRanking,
  hrefPaginaRanking,
  ordenarAlbunsPorMediaDesc,
  passosAnimacaoRanking,
  posicaoNoRecorteLocal,
  type PosicaoRankingItem,
} from "@/lib/ranking-posicao";

describe("ranking-posicao", () => {
  it("ordena por média desc e acha posição 1-based", () => {
    const rows = [
      { id: "a", media_padrinhos: 7 },
      { id: "b", media_padrinhos: 9.2 },
      { id: "c", media_padrinhos: 8 },
    ];
    const ord = ordenarAlbunsPorMediaDesc(rows);
    expect(ord.map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(posicaoNoRecorteLocal(ord, "b")).toEqual({
      posicao: 1,
      total: 3,
    });
    expect(posicaoNoRecorteLocal(ord, "a")).toEqual({
      posicao: 3,
      total: 3,
    });
    expect(posicaoNoRecorteLocal(ord, "x")).toBeNull();
  });

  it("formata legenda compacta", () => {
    const itens: PosicaoRankingItem[] = [
      { chave: "geral", rotulo: "geral", posicao: 12, total: 200 },
      { chave: "ano:1986", rotulo: "de 1986", posicao: 3, total: 40 },
      {
        chave: "genero:Thrash",
        rotulo: "de Thrash",
        posicao: 5,
        total: 80,
      },
    ];
    expect(formatarLegendaPosicoes(itens)).toBe(
      "12º no geral · 3º em 1986 · 5º em Thrash"
    );
    expect(formatarLegendaPosicoes([])).toBeNull();
  });

  it("monta deep-link da notificação de ranking", () => {
    expect(
      hrefNotificacaoRanking({
        slug: "slayer-reign-in-blood",
        chave: "ano:1986",
        antes: 4,
        depois: 2,
      })
    ).toBe(
      "/album/slayer-reign-in-blood?rk=ano%3A1986&rk_de=4&rk_para=2"
    );
  });

  it("preserva rk_de do href em substituições", () => {
    const href = hrefNotificacaoRanking({
      slug: "x",
      chave: "geral",
      antes: 8,
      depois: 5,
    });
    expect(baselineRankingDeHref(href, 5)).toBe(8);
    expect(baselineRankingDeHref("/album/x", 3)).toBe(3);
  });

  it("anima ranking passando pelos números intermediários", () => {
    expect(passosAnimacaoRanking(15, 2)).toEqual([
      14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2,
    ]);
    expect(passosAnimacaoRanking(2, 5)).toEqual([3, 4, 5]);
    expect(passosAnimacaoRanking(4, 4)).toEqual([4]);
    const longo = passosAnimacaoRanking(80, 3);
    expect(longo[0]).toBeLessThan(80);
    expect(longo[longo.length - 1]).toBe(3);
    expect(longo.length).toBeLessThanOrEqual(23);
  });

  it("monta deep-link da legenda para a página de ranking", () => {
    expect(hrefPaginaRanking({ chave: "geral", slug: "reign" })).toBe(
      "/ranking?album=reign&rk=geral"
    );
    expect(
      hrefPaginaRanking({ chave: "ano:1986", slug: "reign" })
    ).toBe("/ranking?album=reign&rk=ano&ano=1986");
    expect(
      hrefPaginaRanking({ chave: "genero:Thrash", slug: "reign" })
    ).toBe("/ranking?album=reign&rk=genero&genero=Thrash");
  });
});
