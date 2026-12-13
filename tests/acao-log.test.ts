import { describe, expect, it } from "vitest";
import {
  mascararEmail,
  mascararTelefone,
  sanitizarErroDetalhe,
  sanitizarMeta,
  sanitizarTextoLog,
} from "@/lib/acao-log";

describe("mascaramento no log", () => {
  it("mascara e-mail e telefone em texto", () => {
    expect(mascararEmail("fulano@example.com")).toBe("fu***@example.com");
    expect(mascararTelefone("5511999998888")).toBe("***8888");
    const t = sanitizarTextoLog(
      "contato fulano@teste.com tel 5511888777666"
    );
    expect(t).toContain("fu***@teste.com");
    expect(t).toContain("***7666");
  });

  it("omite detalhe com palavras sensíveis", () => {
    expect(sanitizarErroDetalhe(new Error("invalid password hash"))).toBe(
      "Detalhe omitido (possível dado sensível)."
    );
  });

  it("sanitiza meta sem chaves sensíveis", () => {
    expect(
      sanitizarMeta({
        nota: 9,
        email: "a@b.co",
        senha_hash: "x",
        telefone: "5511999990000",
      })
    ).toEqual({
      nota: 9,
      email: "a***@b.co",
      telefone: "***0000",
    });
  });
});