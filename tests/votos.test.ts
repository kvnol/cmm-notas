import { describe, expect, it } from "vitest";
import {
  anexarMeusVotos,
  CHAVES_ATRIBUICAO_RECO,
  contemChavesAtribuicaoReco,
  mapaNotasPessoais,
  mapearVotoPublico,
  montarInsertVoto,
  montarUpsertVoto,
  notaPessoalValida,
  validarAtribuicaoRecoCliente,
  VOTO_ON_CONFLICT,
  VOTOS_SELECT_PUBLICO,
} from "@/lib/votos";

describe("voto upsert (sem duplicar)", () => {
  it("usa onConflict album_id,padrinho_id", () => {
    const a = montarUpsertVoto({
      albumId: "album-1",
      padrinhoId: "pad-1",
      nota: 8.5,
    });
    const b = montarUpsertVoto({
      albumId: "album-1",
      padrinhoId: "pad-1",
      nota: 9.0,
    });

    expect(a.onConflict).toBe(VOTO_ON_CONFLICT);
    expect(a.onConflict).toBe("album_id,padrinho_id");
    expect(a.row.album_id).toBe(b.row.album_id);
    expect(a.row.padrinho_id).toBe(b.row.padrinho_id);
    expect(a.row.nota).toBe(8.5);
    expect(b.row.nota).toBe(9.0);
    // mesma chave natural → segundo voto atualiza, não cria outro registro
  });
});

describe("validarAtribuicaoRecoCliente", () => {
  const agora = new Date("2026-12-17T15:00:00.000Z");

  it("aceita exibição há 3 dias", () => {
    const exibido = new Date(agora.getTime() - 3 * 24 * 60 * 60 * 1000);
    const atr = validarAtribuicaoRecoCliente(
      {
        via_reco: "galera",
        reco_exibido_em: exibido.toISOString(),
        reco_posicao: 2,
      },
      agora
    );
    expect(atr).toEqual({
      via_reco: "galera",
      reco_exibido_em: exibido.toISOString(),
      reco_posicao: 2,
    });
  });

  it("descarta exibição há 20 dias", () => {
    const exibido = new Date(agora.getTime() - 20 * 24 * 60 * 60 * 1000);
    expect(
      validarAtribuicaoRecoCliente(
        {
          via_reco: "random",
          reco_exibido_em: exibido.toISOString(),
        },
        agora
      )
    ).toBeNull();
  });

  it("descarta futuro e campos malformados (voto segue sem marca)", () => {
    expect(
      validarAtribuicaoRecoCliente(
        {
          via_reco: "galera",
          reco_exibido_em: new Date(agora.getTime() + 3600_000).toISOString(),
        },
        agora
      )
    ).toBeNull();
    expect(validarAtribuicaoRecoCliente({ nota: 8 }, agora)).toBeNull();
    expect(
      validarAtribuicaoRecoCliente(
        { via_reco: "xyz", reco_exibido_em: agora.toISOString() },
        agora
      )
    ).toBeNull();
    expect(
      validarAtribuicaoRecoCliente(
        { via_reco: "galera", reco_exibido_em: "não-é-data" },
        agora
      )
    ).toBeNull();
  });

  it("insert inclui atribuição só quando válida", () => {
    const atr = validarAtribuicaoRecoCliente(
      {
        via_reco: "random",
        reco_exibido_em: agora.toISOString(),
        reco_posicao: 0,
      },
      agora
    );
    const com = montarInsertVoto({
      albumId: "a",
      padrinhoId: "p",
      nota: 7,
      atribuicao: atr,
    });
    expect(com.via_reco).toBe("random");
    expect(com.reco_exibido_em).toBe(agora.toISOString());
    expect(com.reco_posicao).toBe(0);

    const sem = montarInsertVoto({
      albumId: "a",
      padrinhoId: "p",
      nota: 7,
      atribuicao: null,
    });
    expect(sem.via_reco).toBeUndefined();
  });
});

describe("voto público não vaza atribuição reco", () => {
  it("select público não pede via_reco / reco_exibido_em / reco_posicao", () => {
    for (const k of CHAVES_ATRIBUICAO_RECO) {
      expect(VOTOS_SELECT_PUBLICO.includes(k)).toBe(false);
    }
  });

  it("mapper descarta atribuição mesmo se a linha vier com as colunas", () => {
    // simula select('*') com colunas sensíveis na linha bruta
    const bruto = {
      nota: 8.5,
      atualizado_em: "2026-12-17T12:00:00Z",
      padrinho_id: "pad-1",
      padrinhos: { id: "pad-1", nome: "Ana" },
      via_reco: "galera",
      reco_exibido_em: "2026-12-14T12:00:00Z",
      reco_posicao: 3,
    };
    const publico = mapearVotoPublico(bruto);

    expect(publico).toEqual({
      nota: 8.5,
      padrinho_id: "pad-1",
      padrinho_nome: "Ana",
      atualizado_em: "2026-12-17T12:00:00Z",
    });
    expect(contemChavesAtribuicaoReco(publico)).toBe(false);
    expect(contemChavesAtribuicaoReco(bruto)).toBe(true);
    expect(
      contemChavesAtribuicaoReco({ votos: [publico], via_reco: "galera" })
    ).toBe(true);
  });
});

describe("meu_voto no card", () => {
  it("só aceita nota finita entre 0 e 10", () => {
    expect(notaPessoalValida(8.5)).toBe(true);
    expect(notaPessoalValida(0)).toBe(true);
    expect(notaPessoalValida(10)).toBe(true);
    expect(notaPessoalValida(null)).toBe(false);
    expect(notaPessoalValida(undefined)).toBe(false);
    expect(notaPessoalValida(NaN)).toBe(false);
    expect(notaPessoalValida(11)).toBe(false);
    expect(notaPessoalValida(-1)).toBe(false);
    expect(notaPessoalValida("8")).toBe(false);
  });

  it("anexa só álbuns presentes no mapa do padrinho", () => {
    const mapa = mapaNotasPessoais([
      { album_id: "a1", nota: 9 },
      { album_id: "lixo", nota: "x" },
    ]);
    expect(mapa.get("a1")).toBe(9);
    expect(mapa.has("lixo")).toBe(false);

    const comSessao = anexarMeusVotos(
      [{ id: "a1" }, { id: "a2" }],
      mapa
    );
    expect(comSessao[0]?.meu_voto).toBe(9);
    expect(comSessao[1]?.meu_voto).toBeNull();

    const semSessao = anexarMeusVotos([{ id: "a1" }], null);
    expect(semSessao[0]?.meu_voto).toBeNull();
  });
});
