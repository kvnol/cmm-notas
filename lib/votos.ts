/** Garante 1 voto por padrinho/álbum via upsert na unique (album_id, padrinho_id). */
export const VOTO_ON_CONFLICT = "album_id,padrinho_id";

/**
 * Select do “Quem votou” / detalhe do álbum.
 * Nunca incluir via_reco | reco_exibido_em | reco_posicao (privacidade).
 */
export const VOTOS_SELECT_PUBLICO =
  "nota, atualizado_em, padrinho_id, padrinhos(id, nome)";

export const CHAVES_ATRIBUICAO_RECO = [
  "via_reco",
  "reco_exibido_em",
  "reco_posicao",
] as const;

/** Janela de atribuição reco → nota (alinhada ao localStorage). */
export const RECO_ATRIBUICAO_DIAS = 14;

export type ViaReco = "galera" | "random";

export type AtribuicaoRecoValida = {
  via_reco: ViaReco;
  reco_exibido_em: string;
  reco_posicao: number | null;
};

/**
 * Valida marca de atribuição vinda do cliente.
 * Valores inválidos → null (voto segue sem atribuição; nunca rejeita a nota).
 */
export function validarAtribuicaoRecoCliente(
  body: unknown,
  agora = new Date()
): AtribuicaoRecoValida | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;

  const via = o.via_reco;
  if (via !== "galera" && via !== "random") return null;

  const rawTs = o.reco_exibido_em;
  if (typeof rawTs !== "string" && typeof rawTs !== "number") return null;
  const exibido = new Date(rawTs);
  if (Number.isNaN(exibido.getTime())) return null;

  const agoraMs = agora.getTime();
  // tolerância 60s de relógio adiantado
  if (exibido.getTime() > agoraMs + 60_000) return null;

  const dias = (agoraMs - exibido.getTime()) / (1000 * 60 * 60 * 24);
  if (dias < 0 || dias > RECO_ATRIBUICAO_DIAS) return null;

  let reco_posicao: number | null = null;
  if (
    typeof o.reco_posicao === "number" &&
    Number.isInteger(o.reco_posicao) &&
    o.reco_posicao >= 0 &&
    o.reco_posicao < 1000
  ) {
    reco_posicao = o.reco_posicao;
  }

  return {
    via_reco: via,
    reco_exibido_em: exibido.toISOString(),
    reco_posicao,
  };
}

export function montarUpsertVoto(input: {
  albumId: string;
  padrinhoId: string;
  nota: number;
}) {
  return {
    row: {
      album_id: input.albumId,
      padrinho_id: input.padrinhoId,
      nota: input.nota,
      atualizado_em: new Date().toISOString(),
    },
    onConflict: VOTO_ON_CONFLICT,
  };
}

/** Insert da 1ª nota — atribuição opcional (nunca em update). */
export function montarInsertVoto(input: {
  albumId: string;
  padrinhoId: string;
  nota: number;
  atribuicao?: AtribuicaoRecoValida | null;
}) {
  const row: Record<string, unknown> = {
    album_id: input.albumId,
    padrinho_id: input.padrinhoId,
    nota: input.nota,
    atualizado_em: new Date().toISOString(),
  };
  if (input.atribuicao) {
    row.via_reco = input.atribuicao.via_reco;
    row.reco_exibido_em = input.atribuicao.reco_exibido_em;
    row.reco_posicao = input.atribuicao.reco_posicao;
  }
  return row;
}

/** Nota pessoal válida (0–10). Evita badge “Sua nota” com lixo/cache. */
export function notaPessoalValida(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10;
}

/**
 * Mapeia linha de votos → payload público.
 * Só copia campos permitidos — mesmo se o select for `*`, a atribuição não vaza.
 */
export function mapearVotoPublico(v: {
  nota: unknown;
  atualizado_em: string;
  padrinho_id?: string | null;
  padrinhos?: unknown;
}): {
  nota: number;
  padrinho_id: string | null;
  padrinho_nome: string;
  atualizado_em: string;
} {
  const p = v.padrinhos as { id?: string; nome?: string } | null;
  return {
    nota: Number(v.nota),
    padrinho_id: p?.id ?? v.padrinho_id ?? null,
    padrinho_nome: p?.nome ?? "Padrinho",
    atualizado_em: v.atualizado_em,
  };
}

/** True se o objeto (ou itens de array) contém alguma chave de atribuição reco. */
export function contemChavesAtribuicaoReco(value: unknown): boolean {
  if (value == null) return false;
  if (Array.isArray(value)) {
    return value.some((item) => contemChavesAtribuicaoReco(item));
  }
  if (typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  for (const k of CHAVES_ATRIBUICAO_RECO) {
    if (Object.prototype.hasOwnProperty.call(obj, k)) return true;
  }
  for (const child of Object.values(obj)) {
    if (contemChavesAtribuicaoReco(child)) return true;
  }
  return false;
}

/** Respostas com `meu_voto` nunca podem ir para CDN/SW compartilhado. */
export const CACHE_CONTROL_PERSONALIZADO = "private, no-store";

export function mapaNotasPessoais(
  votos: { album_id: string; nota: unknown }[]
): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const v of votos) {
    const nota = Number(v.nota);
    if (!notaPessoalValida(nota)) continue;
    mapa.set(v.album_id, nota);
  }
  return mapa;
}

/** Anexa só notas do padrinho atual; sem sessão zera `meu_voto`. */
export function anexarMeusVotos<T extends { id: string }>(
  albuns: T[],
  mapa: Map<string, number> | null
): (T & { meu_voto: number | null })[] {
  return albuns.map((a) => ({
    ...a,
    meu_voto: mapa?.has(a.id) ? mapa.get(a.id)! : null,
  }));
}
