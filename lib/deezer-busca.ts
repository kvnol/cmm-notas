export type TipoBuscaDeezer = "banda" | "album" | "musica";

export type SugestaoDeezer = {
  id: string;
  rotulo: string;
  detalhe: string | null;
  imagem: string | null;
};

export function ehTipoBuscaDeezer(valor: string | null): valor is TipoBuscaDeezer {
  return valor === "banda" || valor === "album" || valor === "musica";
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function imagemSegura(valor: unknown): string | null {
  const url = texto(valor);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function juntar(partes: string[]): string {
  return partes.filter(Boolean).join(" — ").slice(0, 160);
}

function normalizarBusca(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function relevancia(rotulo: string, consulta: string): number {
  const nome = normalizarBusca(rotulo);
  const termo = normalizarBusca(consulta);
  if (!termo) return 1;
  if (nome === termo) return 100;
  if (nome.startsWith(termo)) return 80;
  if (nome.includes(termo)) return 70;
  const tokens = termo.split(" ").filter((t) => t.length > 1);
  if (!tokens.length) return 0;
  const hits = tokens.filter((t) => nome.includes(t)).length;
  if (hits === tokens.length) return 55;
  if (hits > 0) return 10 + hits;
  return 0;
}

export function sugestoesDeezer(
  tipo: TipoBuscaDeezer,
  payload: unknown,
  consulta = ""
): SugestaoDeezer[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];

  const out: SugestaoDeezer[] = [];
  const vistos = new Set<string>();

  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const row = item as {
      id?: unknown;
      name?: unknown;
      title?: unknown;
      picture_small?: unknown;
      cover_small?: unknown;
      artist?: { name?: unknown };
      album?: { title?: unknown; cover_small?: unknown };
    };

    let rotulo = "";
    let detalhe: string | null = null;
    let imagem: string | null = null;

    if (tipo === "banda") {
      rotulo = texto(row.name).slice(0, 160);
      imagem = imagemSegura(row.picture_small);
    } else if (tipo === "album") {
      const artista = texto(row.artist?.name);
      const titulo = texto(row.title);
      rotulo = juntar([artista, titulo]);
      detalhe = null;
      imagem = imagemSegura(row.cover_small);
    } else {
      const artista = texto(row.artist?.name);
      const titulo = texto(row.title);
      rotulo = juntar([artista, titulo]);
      detalhe = texto(row.album?.title) || null;
      imagem = imagemSegura(row.album?.cover_small);
    }

    if (!rotulo) continue;
    const chave = rotulo.toLocaleLowerCase("pt-BR");
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({
      id: `${tipo}-${String(row.id ?? chave)}`,
      rotulo,
      detalhe,
      imagem,
    });
  }

  if (!consulta.trim()) return out.slice(0, 8);

  const scored = out.map((item, i) => ({
    item,
    i,
    score: relevancia(item.rotulo, consulta),
  }));
  const completos = scored
    .filter((row) => row.score >= 55)
    .sort((a, b) => b.score - a.score || a.i - b.i);
  const parciais = scored
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i);
  const escolhidos = completos.length
    ? completos
    : parciais.length
      ? parciais
      : scored;
  return escolhidos.slice(0, 8).map((row) => row.item);
}

export function urlBuscaDeezer(tipo: TipoBuscaDeezer, q: string): string {
  const termo = encodeURIComponent(q);
  if (tipo === "banda") {
    return `https://api.deezer.com/search/artist?q=${termo}&limit=25`;
  }
  if (tipo === "album") {
    return `https://api.deezer.com/search/album?q=${termo}&limit=25`;
  }
  return `https://api.deezer.com/search/track?q=${termo}&limit=25`;
}
