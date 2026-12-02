import * as XLSX from "xlsx";

export type LinhaAlbum = {
  episodio: number | null;
  banda: string;
  album: string;
  nota: number;
};

function limparTexto(valor: unknown): string {
  if (valor == null) return "";
  return String(valor).trim().replace(/\s+/g, " ");
}

/** Converte nota com vírgula/ponto para number; null se inválida. */
export function parseNota(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  if (typeof valor === "number") {
    if (Number.isNaN(valor)) return null;
    return Math.round(valor * 10) / 10;
  }
  const s = String(valor).trim().replace(",", ".");
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 10) / 10;
}

function parseEpisodio(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  const n = typeof valor === "number" ? valor : Number(String(valor).trim());
  if (Number.isNaN(n)) return null;
  return Math.trunc(n);
}

/**
 * Lê a aba "Dados Gerais" de um buffer XLSX.
 * Ignora linhas vazias, sem banda/álbum ou sem nota numérica.
 */
export function parsePlanilha(buffer: ArrayBuffer | Buffer): LinhaAlbum[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName =
    workbook.SheetNames.find(
      (n) => n.trim().toLowerCase() === "dados gerais"
    ) ?? workbook.SheetNames[0];

  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: true,
  });

  const resultado: LinhaAlbum[] = [];

  for (const row of rows) {
    // Colunas podem variar em acentuação/capitalização
    const keys = Object.keys(row);
    const get = (...candidatos: string[]) => {
      const found = keys.find((k) =>
        candidatos.some((c) => {
          const norm = (s: string) =>
            s
              .trim()
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "");
          return norm(k) === norm(c);
        })
      );
      return found ? row[found] : undefined;
    };

    const banda = limparTexto(get("Banda", "banda"));
    const album = limparTexto(get("Álbum", "Album", "album", "Álbum "));
    const nota = parseNota(get("Nota", "nota"));
    const episodio = parseEpisodio(get("Episódio", "Episodio", "episodio"));

    if (!banda || !album || nota == null) continue;
    if (nota < 0 || nota > 10) continue;

    resultado.push({ episodio, banda, album, nota });
  }

  return resultado;
}
