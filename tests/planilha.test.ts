import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { parseNota, parsePlanilha } from "@/lib/planilha";

function workbookComLinhas(
  rows: Array<(string | number | null)[]>
): Buffer {
  const aoa = [["Episódio", "Banda", "Álbum", "Nota"], ...rows];
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "Dados Gerais");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

describe("parseNota", () => {
  it("aceita vírgula e ponto", () => {
    expect(parseNota("8,5")).toBe(8.5);
    expect(parseNota("9.0")).toBe(9);
    expect(parseNota(7.3)).toBe(7.3);
  });

  it("rejeita lixo", () => {
    expect(parseNota("")).toBeNull();
    expect(parseNota("abc")).toBeNull();
  });
});

describe("parsePlanilha", () => {
  it("ignora linhas sujas e trim espaços", () => {
    const buf = workbookComLinhas([
      [1, "Metallica  ", "  Master of Puppets", "9,5"],
      [2, "", "Sem banda", "8"],
      [3, "Banda", "", "8"],
      [383, null, null, null],
      ["", "Só lixo", null, "não número"],
      [4, "Iron Maiden", "Powerslave", 10],
    ]);

    const linhas = parsePlanilha(buf);
    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toMatchObject({
      banda: "Metallica",
      album: "Master of Puppets",
      nota: 9.5,
      episodio: 1,
    });
    expect(linhas[1].banda).toBe("Iron Maiden");
  });
});
