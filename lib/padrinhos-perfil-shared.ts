export const TOP_LIMITE = 5;
export const TOP_ITEM_MAX = 160;
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 30;

export const MAX_LINKS_REDE = 20;
export const MAX_TITULO_REDE = 60;
export const MAX_URL_REDE = 300;

export type LinkRede = {
  titulo: string;
  url: string;
};

export type RedesSociais = LinkRede[];

const REDES_LEGADO = [
  { key: "instagram", label: "Instagram", base: "https://instagram.com/" },
  { key: "twitter", label: "X / Twitter", base: "https://x.com/" },
  { key: "facebook", label: "Facebook", base: "https://facebook.com/" },
  { key: "youtube", label: "YouTube", base: "https://youtube.com/" },
  { key: "tiktok", label: "TikTok", base: "https://tiktok.com/@" },
  { key: "spotify", label: "Spotify", base: "https://open.spotify.com/user/" },
  { key: "site", label: "Site", base: "https://" },
] as const;

type RedeLegadoKey = (typeof REDES_LEGADO)[number]["key"];

export type PapelPadrinho = "admin" | "editor";

export function normalizarPapel(valor: unknown): PapelPadrinho | null {
  if (valor === "admin" || valor === "editor") return valor;
  return null;
}

export type PadrinhoResumo = {
  id: string;
  nome: string;
  foto_url: string | null;
  nickname?: string | null;
  qtd_notas?: number;
  papel?: PapelPadrinho | null;
  eh_caster?: boolean;
};

export type AlbumNotaPadrinho = {
  slug: string;
  banda: string;
  album: string;
  capa_url: string | null;
  nota: number;
  atualizado_em: string;
};

export type AlbumCatalogoRef = {
  slug: string;
  banda: string;
  album: string;
  /** Gêneros do cadastro (ex.: enrich Discogs/Deezer/iTunes). */
  generos?: string[];
};

export type PadrinhoPerfilPublico = {
  id: string;
  nome: string;
  nickname: string | null;
  foto_url: string | null;
  papel: PapelPadrinho | null;
  eh_caster: boolean;
  /** Episódios/álbuns em que aparece como caster (notas vinculadas). */
  qtd_programas_caster: number;
  redes: RedesSociais;
  top_bandas: string[];
  top_albuns: string[];
  /** Slug do álbum no catálogo da planilha, ou null quando não há review. */
  top_albuns_slug: (string | null)[];
  top_musicas: string[];
  criado_em: string;
  qtd_notas: number;
  media_notas: number | null;
  maior_nota: number | null;
  menor_nota: number | null;
  albuns_maior: AlbumNotaPadrinho[];
  albuns_menor: AlbumNotaPadrinho[];
  albuns: AlbumNotaPadrinho[];
};

export type PadrinhoPerfilEditavel = {
  id: string;
  nome: string;
  nickname: string | null;
  foto_url: string | null;
  papel?: PapelPadrinho | null;
  redes: RedesSociais;
  top_bandas: string[];
  top_albuns: string[];
  top_musicas: string[];
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ehUuid(id: string): boolean {
  return UUID_RE.test(id);
}

export function decodificarChavePerfil(chave: string): string {
  try {
    return decodeURIComponent(chave).trim();
  } catch {
    return chave.trim();
  }
}

export function perfilHref(id: string, nickname?: string | null): string {
  const nick = nickname?.trim();
  return `/padrinho/${nick || id}`;
}

export function normalizarNickname(valor: string): string {
  return valor
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/[-_]{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

export function nicknameValido(valor: string): boolean {
  if (valor.length < NICKNAME_MIN || valor.length > NICKNAME_MAX) return false;
  if (ehUuid(valor)) return false;
  return /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(valor);
}

export function colunaNicknameAusente(
  err: { message?: string } | null
): boolean {
  return /nickname/i.test(err?.message ?? "");
}

export function colunaPerfilAusente(err: { message?: string } | null): boolean {
  const msg = err?.message ?? "";
  return (
    /column .* does not exist/i.test(msg) ||
    /foto_url|top_bandas|top_albuns|top_musicas|\bredes\b/i.test(msg)
  );
}

export function partirRotuloMusical(valor: string): {
  artista: string;
  titulo: string | null;
} {
  const texto = valor.trim();
  const match = texto.match(/^(.*?)\s+[—–-]\s+(.+)$/);
  if (!match?.[1] || !match[2]) return { artista: texto, titulo: null };
  return { artista: match[1].trim(), titulo: match[2].trim() || null };
}

function normalizarNome(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function semEdicao(valor: string): string {
  return normalizarNome(valor.replace(/\([^)]*\)|\[[^\]]*\]/g, " "));
}

function escolherAlbum(itens: AlbumCatalogoRef[]): AlbumCatalogoRef {
  return [...itens].sort(
    (a, b) => a.album.length - b.album.length || a.slug.localeCompare(b.slug)
  )[0]!;
}

/** Encontra o álbum da planilha correspondente ao rótulo salvo no perfil. */
export function acharAlbumCatalogo(
  rotulo: string,
  catalogo: AlbumCatalogoRef[]
): AlbumCatalogoRef | null {
  const { artista, titulo } = partirRotuloMusical(rotulo);
  const nomeAlbum = titulo ?? rotulo.trim();
  const albumNorm = normalizarNome(nomeAlbum);
  const albumBase = semEdicao(nomeAlbum);
  if (!albumNorm) return null;

  const artistaNorm = normalizarNome(artista);
  const candidatos = titulo
    ? catalogo.filter((item) => normalizarNome(item.banda) === artistaNorm)
    : catalogo;

  const exatos = candidatos.filter(
    (item) => normalizarNome(item.album) === albumNorm
  );
  if (exatos.length === 1 || (titulo && exatos.length > 0)) {
    return escolherAlbum(exatos);
  }
  if (!titulo && exatos.length > 1) return null;

  const aproximados = candidatos.filter((item) => {
    const base = semEdicao(item.album);
    return Boolean(base) && Boolean(albumBase) && base === albumBase;
  });
  if (aproximados.length === 1 || (titulo && aproximados.length > 0)) {
    return escolherAlbum(aproximados);
  }
  return null;
}

export type OrdemAlbunsNota = "recentes" | "nota_desc" | "nota_asc";

export function ordenarAlbunsNota(
  albuns: AlbumNotaPadrinho[],
  ordem: OrdemAlbunsNota
): AlbumNotaPadrinho[] {
  const copia = [...albuns];
  copia.sort((a, b) => {
    if (ordem === "nota_desc" || ordem === "nota_asc") {
      const delta = ordem === "nota_desc" ? b.nota - a.nota : a.nota - b.nota;
      if (delta !== 0) return delta;
    }
    const tempo = b.atualizado_em.localeCompare(a.atualizado_em);
    if (tempo !== 0) return tempo;
    return a.slug.localeCompare(b.slug);
  });
  return copia;
}

export function mediaDasNotas(notas: number[]): number | null {
  if (!notas.length) return null;
  const soma = notas.reduce((acc, nota) => acc + nota, 0);
  return Math.round((soma / notas.length) * 10) / 10;
}

export function limparTopLista(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  for (const item of arr) {
    if (typeof item !== "string") continue;
    const t = item.trim().slice(0, TOP_ITEM_MAX);
    if (!t) continue;
    out.push(t);
    if (out.length >= TOP_LIMITE) break;
  }
  return out;
}

function hostPermitido(url: URL): boolean {
  return url.protocol === "https:" || url.protocol === "http:";
}

/** Aceita domínio ou URL e devolve um link http(s) seguro. */
export function normalizarLink(valor: string | undefined | null): string | null {
  const raw = valor?.trim();
  if (!raw || raw.length > MAX_URL_REDE) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) {
    return null;
  }

  const candidato = /^https?:\/\//i.test(raw)
    ? raw
    : `https://${raw.replace(/^\/+/, "")}`;

  try {
    const u = new URL(candidato);
    if (!hostPermitido(u) || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function normalizarRedeLegado(
  key: RedeLegadoKey,
  valor: string | undefined | null
): string | null {
  const raw = valor?.trim();
  if (!raw) return null;
  const direto = normalizarLink(raw);
  if (direto) return direto;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;

  const meta = REDES_LEGADO.find((r) => r.key === key);
  if (!meta) return null;
  const handle = raw.replace(/^@+/, "").replace(/^\/+/, "").split(/[/?#]/)[0] ?? "";
  if (!handle || handle.length > 80 || /\s/.test(handle)) return null;
  try {
    const u = new URL(`${meta.base}${encodeURIComponent(handle)}`);
    return hostPermitido(u) ? u.toString() : null;
  } catch {
    return null;
  }
}

function lerListaRedes(input: unknown[]): RedesSociais {
  const out: RedesSociais = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as { titulo?: unknown; url?: unknown; link?: unknown };
    const titulo =
      typeof row.titulo === "string"
        ? row.titulo.trim().slice(0, MAX_TITULO_REDE)
        : "";
    const bruto =
      typeof row.url === "string"
        ? row.url
        : typeof row.link === "string"
          ? row.link
          : "";
    const url = normalizarLink(bruto);
    if (!titulo || !url) continue;
    out.push({ titulo, url });
    if (out.length >= MAX_LINKS_REDE) break;
  }
  return out;
}

function lerRedesLegado(input: Record<string, unknown>): RedesSociais {
  const out: RedesSociais = [];
  for (const rede of REDES_LEGADO) {
    const v = input[rede.key];
    if (typeof v !== "string") continue;
    const url = normalizarRedeLegado(rede.key, v);
    if (url) out.push({ titulo: rede.label, url });
  }
  return out;
}

/** Lê a lista salva e converte o formato antigo de redes fixas. */
export function lerRedes(input: unknown): RedesSociais {
  if (Array.isArray(input)) return lerListaRedes(input);
  if (!input || typeof input !== "object") return [];
  return lerRedesLegado(input as Record<string, unknown>);
}

export function prepararRedes(
  input: unknown
): { redes: RedesSociais } | { erro: string } {
  if (input == null) return { redes: [] };
  if (!Array.isArray(input)) return { erro: "Lista de links inválida." };
  if (input.length > MAX_LINKS_REDE) {
    return { erro: `Você pode adicionar no máximo ${MAX_LINKS_REDE} links.` };
  }

  const redes: RedesSociais = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const row = item as { titulo?: unknown; url?: unknown };
    const titulo = typeof row.titulo === "string" ? row.titulo.trim() : "";
    const link = typeof row.url === "string" ? row.url.trim() : "";
    if (!titulo && !link) continue;
    if (!titulo) return { erro: "Informe o título de cada link." };
    if (titulo.length > MAX_TITULO_REDE) {
      return { erro: "Título do link muito longo." };
    }
    if (!link) return { erro: `Informe o link de “${titulo}”.` };
    const url = normalizarLink(link);
    if (!url) {
      return {
        erro: `Link inválido em “${titulo}”. Use um endereço http ou https.`,
      };
    }
    redes.push({ titulo, url });
  }
  return { redes };
}

const FOTO_DATA_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i;

export function fotoValida(foto: string | null): string | null | false {
  if (foto == null) return null;
  const t = foto.trim();
  if (!t) return null;
  if (t.startsWith("https://") || t.startsWith("http://")) {
    try {
      const u = new URL(t);
      if (!hostPermitido(u)) return false;
      return u.toString();
    } catch {
      return false;
    }
  }
  if (!FOTO_DATA_RE.test(t)) return false;
  const b64 = t.split(",")[1] ?? "";
  const bytes = Math.floor((b64.replace(/\s/g, "").length * 3) / 4);
  if (bytes > 280_000) return false;
  return t.replace(/\s/g, "");
}

export function iniciaisNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ""}${partes[partes.length - 1]![0] ?? ""}`.toUpperCase();
}
