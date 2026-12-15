import { afterEach, describe, expect, it } from "vitest";
import {
  codigoAcessoValido,
  exigeCodigoAcesso,
} from "@/lib/access-code";
import { registerSchema, telefoneSchema } from "@/lib/validators";
import { normalizarTelefone } from "@/lib/telefone";

describe("fluxo check → register (código)", () => {
  const prev = process.env.ACCESS_CODE;

  afterEach(() => {
    if (prev === undefined) delete process.env.ACCESS_CODE;
    else process.env.ACCESS_CODE = prev;
  });

  it("exige código quando ACCESS_CODE está definido", () => {
    process.env.ACCESS_CODE = "metal-2026";
    expect(exigeCodigoAcesso()).toBe(true);
    expect(codigoAcessoValido("metal-2026")).toBe(true);
    expect(codigoAcessoValido("errado")).toBe(false);
    expect(codigoAcessoValido(undefined)).toBe(false);
  });

  it("cadastro livre quando ACCESS_CODE está ausente", () => {
    delete process.env.ACCESS_CODE;
    expect(exigeCodigoAcesso()).toBe(false);
    expect(codigoAcessoValido(undefined)).toBe(true);
    expect(codigoAcessoValido("qualquer")).toBe(true);
  });

  it("cadastro livre quando ACCESS_CODE é só espaço", () => {
    process.env.ACCESS_CODE = "   ";
    expect(exigeCodigoAcesso()).toBe(false);
    expect(codigoAcessoValido(undefined)).toBe(true);
  });

  it("valida telefone + nome no register", () => {
    expect(telefoneSchema.safeParse({ telefone: "11999998888" }).success).toBe(
      true
    );
    const ok = registerSchema.safeParse({
      telefone: "(11) 99999-8888",
      nome: "Kvnol",
      codigo: "metal-2026",
    });
    expect(ok.success).toBe(true);

    const curto = registerSchema.safeParse({
      telefone: "11999998888",
      nome: "A",
    });
    expect(curto.success).toBe(false);

    expect(normalizarTelefone("(11) 99999-8888")).toBe("5511999998888");
  });
});
