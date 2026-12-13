import { getSupabase } from "@/lib/supabase";

export const TIPOS_NOTIFICACAO = [
  "comentario_resposta",
  "comentario_curtida",
  "top_nota",
  "voto_menor",
  "perfil_recado",
] as const;

export type TipoNotificacao = (typeof TIPOS_NOTIFICACAO)[number];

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
  atorId: string;
  atorNome: string;
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  recursoId: string;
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

export function textoNotaMenor(atorNome: string, album: string): string {
  return `${atorNome} deu uma nota menor que a sua no álbum ${album}`;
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

export async function criarNotificacao(
  input: CriarNotificacaoInput
): Promise<void> {
  if (input.destinatarioId === input.atorId) return;
  const texto = input.texto.trim().slice(0, 280);
  if (!texto) return;
  try {
    const { error } = await getSupabase().from("notificacoes").upsert(
      {
        destinatario_id: input.destinatarioId,
        ator_id: input.atorId,
        ator_nome: input.atorNome.slice(0, 80),
        tipo: input.tipo,
        texto,
        href: input.href.slice(0, 300),
        recurso_id: input.recursoId.slice(0, 120),
        lida_em: null,
        criado_em: new Date().toISOString(),
      },
      { onConflict: "destinatario_id,tipo,ator_id,recurso_id" }
    );
    if (error && !colunaNotificacoesAusente(error)) {
      console.error("[notificacoes]", error);
    }
  } catch (e) {
    console.error("[notificacoes] falha ao criar", e);
  }
}