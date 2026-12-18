import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { getSupabase } from "@/lib/supabase";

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

export async function jaNotificouRecentemente(opts: {
  destinatarioId: string;
  tipo: TipoNotificacao;
  recursoId: string;
  horas: number;
}): Promise<boolean> {
  try {
    const desde = new Date(Date.now() - opts.horas * 3600 * 1000).toISOString();
    const { data, error } = await getSupabase()
      .from("notificacoes")
      .select("id")
      .eq("destinatario_id", opts.destinatarioId)
      .eq("tipo", opts.tipo)
      .eq("recurso_id", opts.recursoId)
      .gte("criado_em", desde)
      .limit(1);
    if (error) {
      if (!colunaNotificacoesAusente(error)) console.error(error);
      return false;
    }
    return Boolean(data?.length);
  } catch {
    return false;
  }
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

/** Bucket 0–10 usado no gráfico de distribuição. */
export function faixaDistribuicaoNota(nota: number): string {
  return String(Math.min(10, Math.max(0, Math.round(nota))));
}

/** Deep-link notificação nota menor → álbum com highlight na faixa. */
export function hrefNotificacaoNotaMenor(slug: string, nota: number): string {
  const q = new URLSearchParams({ vn: faixaDistribuicaoNota(nota) });
  return `/album/${encodeURIComponent(slug)}?${q.toString()}#distribuicao`;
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

async function idsPadrinhosAtivos(excetoId?: string): Promise<string[]> {
  const supabase = getSupabase();
  const ids: string[] = [];
  const pagina = 1000;
  for (let from = 0; ; from += pagina) {
    let query = supabase
      .from("padrinhos")
      .select("id")
      .eq("ativo", true)
      .range(from, from + pagina - 1);
    if (excetoId) query = query.neq("id", excetoId);
    const { data, error } = await query;
    if (error) {
      console.error("[notificacoes] listar padrinhos", error);
      return ids;
    }
    if (!data?.length) break;
    ids.push(...data.map((d) => d.id));
    if (data.length < pagina) break;
  }
  return ids;
}

export async function notificarTodosPadrinhos(opts: {
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  recursoId: string;
  atorId?: string | null;
  atorNome?: string | null;
  excetoId?: string;
}): Promise<void> {
  const texto = opts.texto.trim().slice(0, 280);
  if (!texto) return;
  const ids = await idsPadrinhosAtivos(opts.excetoId);
  if (!ids.length) return;
  const agora = new Date().toISOString();
  const lote = 100;
  const supabase = getSupabase();
  for (let i = 0; i < ids.length; i += lote) {
    const linhas = ids.slice(i, i + lote).map((destinatario_id) => ({
      destinatario_id,
      ator_id: opts.atorId ?? null,
      ator_nome: opts.atorNome?.slice(0, 80) ?? null,
      tipo: opts.tipo,
      texto,
      href: opts.href.slice(0, 300),
      recurso_id: opts.recursoId.slice(0, 120),
      lida_em: null,
      criado_em: agora,
    }));
    const { error } = await supabase.from("notificacoes").insert(linhas);
    if (error && !colunaNotificacoesAusente(error)) {
      console.error("[notificacoes] lote", error);
    }
  }
}

/** Avisa todos os padrinhos ativos (exceto o recém-cadastrado). */
export async function notificarCadastroNovoPadrinho(opts: {
  id: string;
  nome: string;
}): Promise<void> {
  try {
    await notificarTodosPadrinhos({
      tipo: "novo_padrinho",
      texto: textoNovoPadrinho(opts.nome),
      href: perfilHref(opts.id),
      recursoId: opts.id,
      atorId: opts.id,
      atorNome: opts.nome,
      excetoId: opts.id,
    });
  } catch (e) {
    console.error("[notificacoes] cadastro", e);
  }
}

/** Avisa todos os padrinhos ativos sobre álbuns novos no catálogo. */
export async function notificarNovosAlbuns(
  albuns: { slug: string; banda: string; album: string }[]
): Promise<void> {
  if (!albuns.length) return;
  try {
    for (const a of albuns) {
      await notificarTodosPadrinhos({
        tipo: "novo_album",
        texto: textoNovoAlbum(a.banda, a.album),
        href: `/album/${a.slug}`,
        recursoId: a.slug,
        atorNome: "Padrinhos CMM",
      });
    }
  } catch (e) {
    console.error("[notificacoes] novos álbuns", e);
  }
}