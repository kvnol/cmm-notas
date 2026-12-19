/**
 * Tipos e helpers seguros para o client bundle.
 * Funções que falam com o banco ficam em `lib/notificacoes.ts`.
 */

export const TIPOS_NOTIFICACAO = [
  "comentario_resposta",
  "comentario_curtida",
  "top_nota",
  "voto_menor",
  "perfil_recado",
  "novo_padrinho",
  "novo_album",
  "batalha_nova",
  "batalha_rodada",
  "batalha_resultado",
  "album_discussao",
  "compatibilidade",
  "top5_comum",
  "ranking_movimento",
  "batalha_recado",
  "seguindo",
  "novo_seguidor",
  "papel_staff",
  "caster_programa",
] as const;

export type TipoNotificacao = (typeof TIPOS_NOTIFICACAO)[number];

/** Aba do painel: direta/pessoal vs ambient/broadcast. */
export type AbaNotificacao = "importante" | "geral";

/**
 * Importante = alguém te falou / te seguiu / batalha / nota no seu top.
 * Geral = ranking, catálogo e comunidade em massa.
 */
export const TIPOS_NOTIFICACAO_GERAL = [
  "ranking_movimento",
  "novo_padrinho",
  "novo_album",
] as const satisfies readonly TipoNotificacao[];

const TIPOS_GERAL = new Set<string>(TIPOS_NOTIFICACAO_GERAL);

export function abaNotificacao(tipo: TipoNotificacao): AbaNotificacao {
  return TIPOS_GERAL.has(tipo) ? "geral" : "importante";
}

export type Notificacao = {
  id: string;
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  ator_nome: string | null;
  lida: boolean;
  criado_em: string;
};

export type CriarNotificacaoInput = {
  destinatarioId: string;
  /** Quem gerou o aviso; null = sistema. */
  atorId?: string | null;
  atorNome: string;
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  recursoId: string;
  /**
   * Permite destinatário === ator (avisos do sistema para você mesmo,
   * ex.: virou editor / nota de caster).
   */
  permitirAuto?: boolean;
};

export function colunaNotificacoesAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42P01" || err?.code === "PGRST205") {
    return /notificacoes/i.test(mensagem);
  }
  return /notificacoes|relation.*notificacoes.*does not exist/i.test(mensagem);
}

export function rotuloTipoTop(tipo: string): string {
  if (tipo === "bandas") return "bandas";
  if (tipo === "albuns") return "álbuns";
  if (tipo === "musicas") return "músicas";
  return tipo;
}

export function textoRespostaComentario(
  atorNome: string,
  albumRotulo: string
): string {
  return `${atorNome} respondeu seu comentário em ${albumRotulo}`;
}

export function textoCurtidaComentario(
  atorNome: string,
  albumRotulo: string
): string {
  return `${atorNome} curtiu seu comentário em ${albumRotulo}`;
}

export function textoNotaTop(
  atorNome: string,
  nota: number,
  tipo: string
): string {
  return `${atorNome} deu nota ${nota.toFixed(1)} no seu top de ${rotuloTipoTop(tipo)}`;
}

export function textoRecadoPerfil(atorNome: string): string {
  return `${atorNome} deixou um recado no seu mural`;
}

export function textoRespostaMural(atorNome: string): string {
  return `${atorNome} respondeu seu recado no mural`;
}

export function textoCurtidaMural(atorNome: string): string {
  return `${atorNome} curtiu seu recado no mural`;
}

export function textoRecadoBatalha(atorNome: string, titulo: string): string {
  return `${atorNome} comentou na batalha ${titulo}`;
}

export function textoRespostaBatalha(atorNome: string, titulo: string): string {
  return `${atorNome} respondeu seu comentário na batalha ${titulo}`;
}

export function textoCurtidaBatalha(atorNome: string, titulo: string): string {
  return `${atorNome} curtiu seu comentário na batalha ${titulo}`;
}

export function textoNovoPadrinho(nome: string): string {
  return `${nome} se cadastrou no Padrinhos CMM`;
}

export function textoNovoSeguidor(nome: string): string {
  return `${nome} passou a te seguir`;
}

export function textoNovoAlbum(banda: string, album: string): string {
  return `Novo álbum no catálogo: ${banda} — ${album}`;
}

export function textoNotaMenor(atorNome: string, album: string): string {
  return `${atorNome} deu uma nota menor que a sua no álbum ${album}`;
}

export function textoPapelStaff(papel: "admin" | "editor"): string {
  return papel === "admin"
    ? "Você agora é administrador no Padrinhos CMM"
    : "Você agora é editor no Padrinhos CMM";
}

export function textoCasterPrograma(
  banda: string,
  album: string,
  nota: number
): string {
  const n = Number(nota).toFixed(1);
  return `Você entrou como caster em ${banda} — ${album} (nota ${n})`;
}

/** Deep-link notificação nota menor → álbum em Quem votou, com highlight na pessoa. */
export function hrefNotificacaoNotaMenor(
  slug: string,
  padrinhoId: string
): string {
  const q = new URLSearchParams({ vp: padrinhoId });
  return `/album/${encodeURIComponent(slug)}?${q.toString()}#votos`;
}

export function idsComNotaMaior(
  votos: { padrinho_id: string; nota: number }[],
  novaNota: number,
  autorId: string
): string[] {
  const vistos = new Set<string>();
  const ids: string[] = [];
  for (const v of votos) {
    if (v.padrinho_id === autorId) continue;
    if (!(v.nota > novaNota)) continue;
    if (vistos.has(v.padrinho_id)) continue;
    vistos.add(v.padrinho_id);
    ids.push(v.padrinho_id);
  }
  return ids;
}
