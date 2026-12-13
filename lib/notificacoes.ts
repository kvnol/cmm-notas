import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { getSupabase } from "@/lib/supabase";

export const TIPOS_NOTIFICACAO = [
  "comentario_resposta",
  "comentario_curtida",
  "top_nota",
  "voto_menor",
  "perfil_recado",
  "novo_padrinho",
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

export function textoNovoPadrinho(nome: string): string {
  return `${nome} se cadastrou no Padrinhos CMM`;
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

/** Avisa todos os padrinhos ativos (exceto o recém-cadastrado). */
export async function notificarCadastroNovoPadrinho(opts: {
  id: string;
  nome: string;
}): Promise<void> {
  try {
    const supabase = getSupabase();
    const texto = textoNovoPadrinho(opts.nome).slice(0, 280);
    const href = perfilHref(opts.id);
    const agora = new Date().toISOString();
    const ids: string[] = [];
    const pagina = 1000;
    for (let from = 0; ; from += pagina) {
      const { data, error } = await supabase
        .from("padrinhos")
        .select("id")
        .eq("ativo", true)
        .neq("id", opts.id)
        .range(from, from + pagina - 1);
      if (error) {
        console.error("[notificacoes] listar padrinhos", error);
        return;
      }
      if (!data?.length) break;
      ids.push(...data.map((d) => d.id));
      if (data.length < pagina) break;
    }

    const lote = 100;
    for (let i = 0; i < ids.length; i += lote) {
      const linhas = ids.slice(i, i + lote).map((destinatario_id) => ({
        destinatario_id,
        ator_id: opts.id,
        ator_nome: opts.nome.slice(0, 80),
        tipo: "novo_padrinho" as const,
        texto,
        href,
        recurso_id: opts.id,
        lida_em: null,
        criado_em: agora,
      }));
      const { error } = await supabase.from("notificacoes").insert(linhas);
      if (error && !colunaNotificacoesAusente(error)) {
        console.error("[notificacoes] cadastro em lote", error);
      }
    }
  } catch (e) {
    console.error("[notificacoes] cadastro", e);
  }
}