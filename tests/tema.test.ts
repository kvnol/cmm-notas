import { describe, expect, it } from "vitest";
import {
  TEMA_BOOT_SCRIPT,
  lerPreferencia,
  resolverTema,
} from "@/lib/tema";

describe("lerPreferencia", () => {
  it("usa o aparelho quando não há escolha salva", () => {
    expect(lerPreferencia(null)).toBe("sistema");
    expect(lerPreferencia("")).toBe("sistema");
    expect(lerPreferencia("auto")).toBe("sistema");
  });

  it("respeita claro e escuro", () => {
    expect(lerPreferencia("light")).toBe("light");
    expect(lerPreferencia("dark")).toBe("dark");
  });
});

describe("resolverTema", () => {
  it("segue o aparelho no primeiro acesso", () => {
    expect(resolverTema("sistema", true)).toBe("light");
    expect(resolverTema("sistema", false)).toBe("dark");
  });

  it("a escolha da conta vence o aparelho", () => {
    expect(resolverTema("light", false)).toBe("light");
    expect(resolverTema("dark", true)).toBe("dark");
  });
});

describe("TEMA_BOOT_SCRIPT", () => {
  it("lê a preferência e o tema do aparelho", () => {
    expect(TEMA_BOOT_SCRIPT).toContain("cmm_tema");
    expect(TEMA_BOOT_SCRIPT).toContain("prefers-color-scheme: light");
    expect(TEMA_BOOT_SCRIPT).toContain("data-tema");
  });
});
