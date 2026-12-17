import { describe, expect, it } from "vitest";
import {
  afinidadeDeMae,
  formatarNotaMeio,
  montarComparacaoVsPodcast,
  type ItemVsPodcast,
} from "@/lib/voce-vs-podcast";

function item(
  partial: Partial<ItemVsPodcast> & Pick<ItemVsPodcast, "slug" | "nota_user" | "nota_podcast">
): ItemVsPodcast {
  return {
    banda: "Banda",
    album: "Álbum",
    capa_url: null,
    qtd_votos: 0,
    delta: partial.nota_user - partial.nota_podcast,
    ...partial,
  };
}

describe("montarComparacaoVsPodcast", () => {
  it("marca poucos dados abaixo de 8 notas", () => {
    const c = montarComparacaoVsPodcast(
      [item({ slug: "a", nota_user: 8, nota_podcast: 8, qtd_votos: 10 })],
      3
    );
    expect(c.pronto).toBe(false);
    expect(c.faltam).toBe(5);
  });

  it("ordena concordâncias por |Δ|≤1 e desempata por votos", () => {
    const c = montarComparacaoVsPodcast(
      [
        item({ slug: "empate-pouco", nota_user: 8, nota_podcast: 8, qtd_votos: 2 }),
        item({ slug: "empate-muito", nota_user: 7, nota_podcast: 7, qtd_votos: 40 }),
        item({ slug: "quase", nota_user: 8, nota_podcast: 7.5, qtd_votos: 5 }),
        item({ slug: "longe", nota_user: 9, nota_podcast: 5, qtd_votos: 99 }),
      ],
      10,
      { topConcordam: 3 }
    );
    // longe |Δ|=4 fora do teto; quase |Δ|=0,5 ok
    expect(c.concordam.map((i) => i.slug)).toEqual([
      "empate-muito",
      "empate-pouco",
      "quase",
    ]);
    expect(c.concordam.every((i) => Math.abs(i.delta) <= 1)).toBe(true);
  });

  it("não lista em concordam o que já está em discordam", () => {
    const c = montarComparacaoVsPodcast(
      [
        item({ slug: "borda", nota_user: 8, nota_podcast: 6.5, qtd_votos: 10 }),
      ],
      10,
      { minDeltaDiscordam: 1.5, maxDeltaConcordam: 2 }
    );
    // |Δ|=1,5 → discordam; mesmo com teto de concordância 2, não duplica
    expect(c.discordam.map((i) => i.slug)).toContain("borda");
    expect(c.concordam.map((i) => i.slug)).not.toContain("borda");
  });

  it("ordena discórdias por |Δ| maior e mostra delta com sinal", () => {
    const c = montarComparacaoVsPodcast(
      [
        item({ slug: "alta", nota_user: 9, nota_podcast: 5, qtd_votos: 3 }),
        item({ slug: "baixa", nota_user: 3, nota_podcast: 9, qtd_votos: 50 }),
        item({ slug: "meia", nota_user: 8, nota_podcast: 6, qtd_votos: 10 }),
      ],
      10,
      { topDiscordam: 2 }
    );
    expect(c.discordam[0]!.slug).toBe("baixa");
    expect(c.discordam[0]!.delta).toBe(-6);
    expect(c.discordam[1]!.slug).toBe("alta");
    expect(c.discordam[1]!.delta).toBe(4);
  });

  it("ignora discórdias com |Δ| < 1,5 e desempata por votos", () => {
    const c = montarComparacaoVsPodcast(
      [
        item({ slug: "fraca", nota_user: 8, nota_podcast: 7.8, qtd_votos: 99 }),
        item({ slug: "empate-a", nota_user: 9, nota_podcast: 7, qtd_votos: 5 }),
        item({ slug: "empate-b", nota_user: 5, nota_podcast: 7, qtd_votos: 40 }),
      ],
      10
    );
    // fraca |Δ|=0,2 fora; empate |Δ|=2 → empate-b (40 votos) antes de empate-a
    expect(c.discordam.map((i) => i.slug)).toEqual(["empate-b", "empate-a"]);
  });

  it("calcula MAE e afinidade %", () => {
    const c = montarComparacaoVsPodcast(
      [
        item({ slug: "a", nota_user: 8, nota_podcast: 6 }),
        item({ slug: "b", nota_user: 5, nota_podcast: 5 }),
      ],
      10
    );
    expect(c.mae).toBe(1);
    expect(c.afinidadePercentual).toBe(90); // 1 - 1/10
    expect(c.nComparaveis).toBe(2);
  });

  it("com exatamente 8 notas fica pronto", () => {
    const c = montarComparacaoVsPodcast([], 8);
    expect(c.pronto).toBe(true);
    expect(c.faltam).toBe(0);
  });

  it("com 0 notas: barra vazia sem erro", () => {
    const c = montarComparacaoVsPodcast([], 0);
    expect(c.pronto).toBe(false);
    expect(c.faltam).toBe(8);
    expect(c.mae).toBeNull();
    expect(c.afinidadePercentual).toBeNull();
    expect(c.concordam).toEqual([]);
    expect(c.discordam).toEqual([]);
  });
});

describe("afinidadeDeMae", () => {
  it("converte MAE em percentual", () => {
    expect(afinidadeDeMae(1.8)).toBe(82);
    expect(afinidadeDeMae(0)).toBe(100);
    expect(afinidadeDeMae(10)).toBe(0);
  });
});

describe("formatarNotaMeio", () => {
  it("arredonda para meio ponto", () => {
    expect(formatarNotaMeio(8.3)).toBe("8.5");
    expect(formatarNotaMeio(8)).toBe("8");
    expect(formatarNotaMeio(7.2)).toBe("7");
  });
});
