import { describe, expect, it } from "vitest";
import {
  mascararTelefone,
  mascararTelefoneExibicao,
  normalizarTelefone,
} from "@/lib/telefone";

describe("normalizarTelefone", () => {
  it("aceita máscara BR com 9º dígito", () => {
    expect(normalizarTelefone("(11) 99999-8888")).toBe("5511999998888");
  });

  it("aceita com +55", () => {
    expect(normalizarTelefone("+55 21 98888-7777")).toBe("5521988887777");
  });

  it("aceita só dígitos com país", () => {
    expect(normalizarTelefone("5511999998888")).toBe("5511999998888");
  });

  it("aceita 10 dígitos (sem 9º)", () => {
    expect(normalizarTelefone("1133334444")).toBe("551133334444");
  });

  it("rejeita inválido", () => {
    expect(normalizarTelefone("123")).toBeNull();
    expect(normalizarTelefone("")).toBeNull();
  });
});

describe("mascararTelefone", () => {
  it("formata progressivamente", () => {
    expect(mascararTelefone("11999998888")).toBe("(11) 99999-8888");
  });
});

describe("mascararTelefoneExibicao", () => {
  it("mascara E.164 para admin", () => {
    expect(mascararTelefoneExibicao("5511999998888")).toBe("(11) *****-8888");
  });
});
