import { describe, expect, it } from "vitest";
import {
  abaNotificacao,
  colunaNotificacoesAusente,
  hrefNotificacaoNotaMenor,
  idsComNotaMaior,
  textoCurtidaComentario,
  textoNotaMenor,
  textoNotaTop,
  textoNovoAlbum,
  textoNovoPadrinho,
  textoNovoSeguidor,
  textoCasterPrograma,
  textoCurtidaBatalha,
  textoPapelStaff,
  textoRecadoBatalha,
  textoRecadoPerfil,
  textoRespostaBatalha,
  textoRespostaComentario,
  textoRespostaMural,
} from "@/lib/notificacoes";
import {
  textoBatalhaEliminado,
  textoBatalhaEncerrada,
  textoBatalhaNova,
  textoBatalhaRodada,
  textoBatalhaVenceu,
  textoCompatibilidade,
  textoDiscussaoAlbum,
  textoRanking,
  textoTop5Comum,
} from "@/lib/notificacoes-engajamento";

describe("textos de notificação", () => {
  it("monta mensagens concretas sem dados sigilosos", () => {
    expect(textoRespostaComentario("Ana", "Slayer — Reign in Blood")).toBe(
      "Ana respondeu seu comentário em Slayer — Reign in Blood"
    );
    expect(textoCurtidaComentario("Ana", "Slayer — Reign in Blood")).toBe(
      "Ana curtiu seu comentário em Slayer — Reign in Blood"
    );
    expect(textoNotaTop("Ana", 9.5, "bandas")).toBe(
      "Ana deu nota 9.5 no seu top de bandas"
    );
    expect(textoNotaMenor("Ana", "Reign in Blood")).toBe(
      "Ana deu uma nota menor que a sua no álbum Reign in Blood"
    );
    expect(
      hrefNotificacaoNotaMenor("slayer-reign-in-blood", "padrinho-uuid")
    ).toBe("/album/slayer-reign-in-blood?vp=padrinho-uuid#votos");
    expect(textoRecadoPerfil("Ana")).toBe(
      "Ana deixou um recado no seu mural"
    );
    expect(textoRespostaMural("Ana")).toBe(
      "Ana respondeu seu recado no mural"
    );
    expect(textoRecadoBatalha("Ana", "Thrash clássico")).toBe(
      "Ana comentou na batalha Thrash clássico"
    );
    expect(textoRespostaBatalha("Ana", "Thrash clássico")).toBe(
      "Ana respondeu seu comentário na batalha Thrash clássico"
    );
    expect(textoCurtidaBatalha("Ana", "Thrash clássico")).toBe(
      "Ana curtiu seu comentário na batalha Thrash clássico"
    );
    expect(textoNovoPadrinho("Ana")).toBe(
      "Ana se cadastrou no Padrinhos CMM"
    );
    expect(textoNovoSeguidor("Ana")).toBe("Ana passou a te seguir");
    expect(textoNovoAlbum("Slayer", "Reign in Blood")).toBe(
      "Novo álbum no catálogo: Slayer — Reign in Blood"
    );
    expect(textoPapelStaff("editor")).toBe(
      "Você agora é editor no Padrinhos CMM"
    );
    expect(textoPapelStaff("admin")).toBe(
      "Você agora é administrador no Padrinhos CMM"
    );
    expect(textoCasterPrograma("Slayer", "Reign in Blood", 9.5)).toBe(
      "Você entrou como caster em Slayer — Reign in Blood (nota 9.5)"
    );
    expect(textoBatalhaNova("Thrash clássico")).toBe(
      "Nova batalha no ar: Thrash clássico"
    );
    expect(textoBatalhaRodada("Thrash clássico", 2)).toMatch(/Thrash clássico/);
    expect(textoBatalhaEncerrada("Thrash clássico", "Reign in Blood")).toBe(
      "A batalha Thrash clássico encerrou. Campeão: Reign in Blood"
    );
    expect(textoBatalhaVenceu("Reign in Blood", "Thrash clássico")).toBe(
      "Reign in Blood avançou na batalha Thrash clássico"
    );
    expect(textoBatalhaEliminado("South of Heaven", "Thrash clássico")).toBe(
      "South of Heaven foi eliminado na batalha Thrash clássico"
    );
    expect(textoDiscussaoAlbum("Ana", "Slayer — Reign in Blood")).toBe(
      "Ana comentou em Slayer — Reign in Blood, que você já votou"
    );
    expect(textoCompatibilidade("Ana", 72)).toBe(
      "Ana combinou 72% com você"
    );
    expect(textoTop5Comum("Ana", "Slayer", "bandas")).toBe(
      "Ana colocou Slayer no Top 5 de bandas (você também tem)"
    );
    expect(textoRanking("Reign in Blood", "de 1986", 4, 2)).toBe(
      "Reign in Blood subiu no ranking de 1986 (4º → 2º)"
    );
    expect(textoRanking("Reign in Blood", "de 1986", 2, 5)).toBe(
      "Reign in Blood desceu no ranking de 1986 (2º → 5º)"
    );
    expect(
      textoRanking("Slayer — Reign in Blood", "geral", 8, 3)
    ).toBe(
      "Slayer — Reign in Blood subiu no ranking geral (8º → 3º)"
    );
  });

  it("avisa só quem já tinha nota maior", () => {
    expect(
      idsComNotaMaior(
        [
          { padrinho_id: "eu", nota: 6 },
          { padrinho_id: "a", nota: 9 },
          { padrinho_id: "b", nota: 6 },
          { padrinho_id: "c", nota: 10 },
        ],
        7,
        "eu"
      )
    ).toEqual(["a", "c"]);
  });
});

describe("abaNotificacao", () => {
  it("separa importante e geral", () => {
    expect(abaNotificacao("novo_seguidor")).toBe("importante");
    expect(abaNotificacao("batalha_rodada")).toBe("importante");
    expect(abaNotificacao("comentario_resposta")).toBe("importante");
    expect(abaNotificacao("papel_staff")).toBe("importante");
    expect(abaNotificacao("caster_programa")).toBe("importante");
    expect(abaNotificacao("ranking_movimento")).toBe("geral");
    expect(abaNotificacao("novo_album")).toBe("geral");
    expect(abaNotificacao("novo_padrinho")).toBe("geral");
  });
});

describe("colunaNotificacoesAusente", () => {
  it("reconhece tabela ausente", () => {
    expect(
      colunaNotificacoesAusente({
        code: "42P01",
        message: 'relation "notificacoes" does not exist',
      })
    ).toBe(true);
  });
});
