import { describe, expect, it } from "vitest";
import {
  colunaPapelAusente,
  podeAvancarBatalhas,
  podeCriarAlbuns,
  podeDefinirPapel,
  podeEditarAlbuns,
  podeEditarBatalhas,
  podeExcluirBatalhas,
  podeAlterarAdminAlvo,
  podeGerirPadrinhos,
  podeRemoverPadrinhoAlvo,
  podeSync,
  podeVerLog,
} from "@/lib/admin-auth";
import { normalizarPapel } from "@/lib/padrinhos-perfil-shared";

describe("colunaPapelAusente", () => {
  it("reconhece papel ou admin ausentes", () => {
    expect(
      colunaPapelAusente({
        code: "42703",
        message: "column padrinhos.papel does not exist",
      })
    ).toBe(true);
    expect(
      colunaPapelAusente({
        code: "PGRST204",
        message: "Could not find the 'admin' column of 'padrinhos' in the schema cache",
      })
    ).toBe(true);
  });

  it("não trata outro erro como coluna de papel ausente", () => {
    expect(
      colunaPapelAusente({
        code: "PGRST204",
        message: "Could not find the 'nickname' column of 'padrinhos' in the schema cache",
      })
    ).toBe(false);
  });
});

describe("normalizarPapel", () => {
  it("aceita admin e editor", () => {
    expect(normalizarPapel("admin")).toBe("admin");
    expect(normalizarPapel("editor")).toBe("editor");
    expect(normalizarPapel("dono")).toBe(null);
    expect(normalizarPapel(true)).toBe(null);
  });
});

describe("permissões por nível", () => {
  it("editor edita álbuns e batalhas, sem criar álbum nem excluir batalha", () => {
    expect(podeEditarAlbuns("editor")).toBe(true);
    expect(podeCriarAlbuns("editor")).toBe(false);
    expect(podeSync("editor")).toBe(false);
    expect(podeGerirPadrinhos("editor")).toBe(false);
    expect(podeDefinirPapel("editor")).toBe(false);
    expect(podeEditarBatalhas("editor")).toBe(true);
    expect(podeAvancarBatalhas("editor")).toBe(true);
    expect(podeExcluirBatalhas("editor")).toBe(false);
  });

  it("admin e dono têm gestão completa", () => {
    for (const nivel of ["admin", "dono"] as const) {
      expect(podeEditarAlbuns(nivel)).toBe(true);
      expect(podeCriarAlbuns(nivel)).toBe(true);
      expect(podeSync(nivel)).toBe(true);
      expect(podeGerirPadrinhos(nivel)).toBe(true);
      expect(podeDefinirPapel(nivel)).toBe(true);
      expect(podeExcluirBatalhas(nivel)).toBe(true);
    }
    expect(podeVerLog("dono")).toBe(true);
    expect(podeVerLog("admin")).toBe(false);
    expect(podeVerLog("editor")).toBe(false);
  });

  it("só o master altera ou remove outro admin", () => {
    expect(podeAlterarAdminAlvo("dono", "admin")).toBe(true);
    expect(podeAlterarAdminAlvo("admin", "admin")).toBe(false);
    expect(podeAlterarAdminAlvo("admin", "editor")).toBe(true);
    expect(podeRemoverPadrinhoAlvo("dono", "admin")).toBe(true);
    expect(podeRemoverPadrinhoAlvo("admin", "admin")).toBe(false);
    expect(podeRemoverPadrinhoAlvo("admin", null)).toBe(true);
  });
});
