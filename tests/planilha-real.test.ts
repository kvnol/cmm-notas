import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { parsePlanilha } from "@/lib/planilha";
import { gerarSlug } from "@/lib/slug";

describe("planilha real Notas_CMM.xlsx", () => {
  it("parseia Dados Gerais sem linhas de lixo", () => {
    const buf = fs.readFileSync(
      path.join(process.cwd(), "data", "Notas_CMM.xlsx")
    );
    const linhas = parsePlanilha(buf);
    expect(linhas.length).toBeGreaterThan(50);
    expect(linhas.every((l) => l.banda && l.album && l.nota != null)).toBe(
      true
    );
    // não deve ter linha com só número solto
    expect(linhas.some((l) => !l.banda)).toBe(false);

    const slugs = new Set(linhas.map((l) => gerarSlug(l.banda, l.album)));
    expect(slugs.size).toBeGreaterThan(40);
  });
});
