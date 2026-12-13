import { criarNotificacao } from "@/lib/notificacoes";
import { getSupabase } from "@/lib/supabase";

export const ACOES_SEGUIR = [
  "notas",
  "tops",
  "comentarios_album",
  "mural",
  "batalha_voto",
  "batalha_comentario",
] as const;

export type AcaoSeguir = (typeof ACOES_SEGUIR)[number];

export type PrefsSeguir = Record<AcaoSeguir, boolean>;

export const PREFS_SEGUIR_PADRAO: PrefsSeguir = {
  notas: true,
  tops: true,
  comentarios_album: true,
  mural: true,
  batalha_voto: true,
  batalha_comentario: true,
};

export const ACOES_SEGUIR_UI: {
  id: AcaoSeguir;
  label: string;
  descricao: string;
}[] = [
  {
    id: "notas",
    label: "Notas em álbuns",
    descricao: "Quando der nota a um álbum",
  },
  {
    id: "tops",
    label: "Top 5",
    descricao: "Quando mudar bandas, álbuns ou músicas",
  },
  {
    id: "comentarios_album",
    label: "Comentários em álbuns",
    descricao: "Quando comentar um álbum",
  },
  {
    id: "mural",
    label: "Recados no mural",
    descricao: "Quando escrever no mural de alguém",
  },
  {
    id: "batalha_voto",
    label: "Votos em batalhas",
    descricao: "Quando votar num confronto",
  },
  {
    id: "batalha_comentario",
    label: "Comentários em batalhas",
    descricao: "Quando comentar numa batalha",
  },
];

export function prefsSeguirPadrao(): PrefsSeguir {
  return { ...PREFS_SEGUIR_PADRAO };
}

export function parsePrefsSeguir(input: unknown): PrefsSeguir | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const prefs = prefsSeguirPadrao();
  for (const acao of ACOES_SEGUIR) {
    if (raw[acao] === undefined) continue;
    if (typeof raw[acao] !== "boolean") return null;
    prefs[acao] = raw[acao];
  }
  return prefs;
}

export function temAlgumaAcaoSeguir(prefs: PrefsSeguir): boolean {
  return ACOES_SEGUIR.some((acao) => prefs[acao]);
}

export function colunaSeguindoAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42P01" || err?.code === "PGRST205") {
    return /seguindo/i.test(mensagem);
  }
  return /seguindo|relation .*seguindo.* does not exist/i.test(mensagem);
}

export function textoSeguindoNota(
  nome: string,
  nota: number,
  rotulo: string
): string {
  return `${nome} deu nota ${nota.toFixed(1)} em ${rotulo}`;
}

export function textoSeguindoTops(nome: string): string {
  return `${nome} atualizou o Top 5`;
}

export function textoSeguindoComentarioAlbum(
  nome: string,
  rotulo: string
): string {
  return `${nome} comentou em ${rotulo}`;
}

export function textoSeguindoMural(nome: string, dono: string): string {
  return `${nome} escreveu no mural de ${dono}`;
}

export function textoSeguindoBatalhaVoto(
  nome: string,
  item: string,
  titulo: string
): string {
  return `${nome} votou em ${item} na batalha ${titulo}`;
}

export function textoSeguindoBatalhaComentario(
  nome: string,
  titulo: string
): string {
  return `${nome} comentou na batalha ${titulo}`;
}

export async function notificarSeguidores(opts: {
  seguidoId: string;
  atorNome: string;
  acao: AcaoSeguir;
  texto: string;
  href: string;
  recursoId: string;
}): Promise<void> {
  try {
    const { data, error } = await getSupabase()
      .from("seguindo")
      .select("seguidor_id")
      .eq("seguido_id", opts.seguidoId)
      .eq(opts.acao, true)
      .limit(200);
    if (error) {
      if (!colunaSeguindoAusente(error)) console.error(error);
      return;
    }
    await Promise.all(
      (data ?? []).map((row) =>
        criarNotificacao({
          destinatarioId: row.seguidor_id,
          atorId: opts.seguidoId,
          atorNome: opts.atorNome,
          tipo: "seguindo",
          texto: opts.texto,
          href: opts.href,
          recursoId: opts.recursoId,
        })
      )
    );
  } catch (e) {
    console.error("[seguindo]", e);
  }
}
