import { describe, expect, it } from "vitest";
import { enderecoRemetente, formatarRemetente } from "@/lib/email";
import { hashSenha, normalizarEmail, senhaConfere, senhaValida } from "@/lib/senha";
import {
  base32Decode,
  base32Encode,
  totp,
  totpValido,
  uriTotp,
} from "@/lib/totp";

describe("remetente do e-mail", () => {
  it("aceita e normaliza os formatos usados no envio", () => {
    expect(formatarRemetente("noreply@seudominio.com")).toBe(
      "noreply@seudominio.com"
    );
    expect(
      formatarRemetente("Padrinhos CMM <noreply@seudominio.com>")
    ).toBe("Padrinhos CMM <noreply@seudominio.com>");
    expect(
      formatarRemetente('"Padrinhos CMM <noreply@seudominio.com>"')
    ).toBe("Padrinhos CMM <noreply@seudominio.com>");
    expect(
      formatarRemetente('"Padrinhos CMM" <noreply@seudominio.com>')
    ).toBe("Padrinhos CMM <noreply@seudominio.com>");
    expect(
      formatarRemetente("Padrinhos CMM noreply@seudominio.com")
    ).toBe("Padrinhos CMM <noreply@seudominio.com>");
    expect(formatarRemetente("Padrinhos CMM")).toBeNull();
    expect(
      enderecoRemetente("Padrinhos CMM <noreply@seudominio.com>")
    ).toBe("noreply@seudominio.com");
  });
});

describe("senha e e-mail", () => {
  it("valida tamanho da senha e formato do e-mail", () => {
    expect(senhaValida("1234567")).toBe(false);
    expect(senhaValida("12345678")).toBe(true);
    expect(normalizarEmail("  Kevin@Example.COM ")).toBe("kevin@example.com");
    expect(normalizarEmail("invalido")).toBeNull();
  });

  it("confere o hash da senha", async () => {
    const hash = await hashSenha("senha-secreta");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await senhaConfere("senha-secreta", hash)).toBe(true);
    expect(await senhaConfere("outra-senha", hash)).toBe(false);
  });
});

describe("google authenticator", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));

  it("gera o código TOTP do vetor RFC 6238", () => {
    expect(secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(secret).toString()).toBe("12345678901234567890");
    expect(totp(secret, 59_000, 8)).toBe("94287082");
    expect(totp(secret, 1_111_111_109_000, 8)).toBe("07081804");
    expect(totpValido(secret, totp(secret, 59_000), 59_000)).toBe(true);
    expect(totpValido(secret, "000000", 59_000)).toBe(false);
  });

  it("monta a URI otpauth", () => {
    expect(uriTotp("ABC", "Kevin")).toContain("otpauth://totp/");
    expect(uriTotp("ABC", "Kevin")).toContain("secret=ABC");
  });
});
