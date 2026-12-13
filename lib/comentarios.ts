import { getSession } from "@/lib/auth";
import { scoreRelevancia } from "./markdown-lite";
import { getSupabase } from "./supabase";

export type ComentarioRow = {
  id: string;
  album_id: string | null;
  perfil_id?: string | null;
  batalha_id?: string | null;
  padrinho_id: string;
  parent_id: string | null;
  texto: string;
  sessao_jti: string;
  criado_em: string;
  atualizado_em: string;
  editado: boolean;
  padrinhos?: { nome: string } | null;
};

export type ComentarioDTO = {
  id: string;
  parent_id: string | null;
  texto: string;
  padrinho_id: string;
  padrinho_nome: string;
  criado_em: string;
  atualizado_em: string;
  editado: boolean;
  likes: number;
  dislikes: number;
  respostas_count: number;
  score: number;
  meu_voto: 1 | -1 | null;
  pode_editar: boolean;
  respostas: ComentarioDTO[];
};

export function montarArvoreComentarios(input: {
  rows: ComentarioRow[];
  likesMap: Map<string, { likes: number; dislikes: number }>;
  meuVotoMap: Map<string, 1 | -1>;
  session: { sub: string; jti: string } | null;
  ordem: "recentes" | "antigos" | "relevantes";
}): ComentarioDTO[] {
  const respostasCount = new Map<string, number>();
  for (const r of input.rows) {
    if (r.parent_id) {
      respostasCount.set(
        r.parent_id,
        (respostasCount.get(r.parent_id) ?? 0) + 1
      );
    }
  }

  const toDto = (r: ComentarioRow): ComentarioDTO => {
    const reac = input.likesMap.get(r.id) ?? { likes: 0, dislikes: 0 };
    const resp = respostasCount.get(r.id) ?? 0;
    const p = r.padrinhos;
    return {
      id: r.id,
      parent_id: r.parent_id,
      texto: r.texto,
      padrinho_id: r.padrinho_id,
      padrinho_nome: p?.nome ?? "Padrinho",
      criado_em: r.criado_em,
      atualizado_em: r.atualizado_em,
      editado: r.editado,
      likes: reac.likes,
      dislikes: reac.dislikes,
      respostas_count: resp,
      score: scoreRelevancia(reac.likes, reac.dislikes, resp),
      meu_voto: input.meuVotoMap.get(r.id) ?? null,
      pode_editar: Boolean(
        input.session &&
          input.session.sub === r.padrinho_id &&
          input.session.jti === r.sessao_jti
      ),
      respostas: [],
    };
  };

  const byId = new Map<string, ComentarioDTO>();
  for (const r of input.rows) {
    byId.set(r.id, toDto(r));
  }

  const roots: ComentarioDTO[] = [];
  for (const dto of byId.values()) {
    if (dto.parent_id && byId.has(dto.parent_id)) {
      byId.get(dto.parent_id)!.respostas.push(dto);
    } else {
      roots.push(dto);
    }
  }

  const cmp = (a: ComentarioDTO, b: ComentarioDTO) => {
    if (input.ordem === "antigos") {
      return (
        new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime()
      );
    }
    if (input.ordem === "relevantes") {
      if (b.score !== a.score) return b.score - a.score;
      return (
        new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()
      );
    }
    // recentes
    return new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime();
  };

  for (const root of roots) {
    root.respostas.sort(cmp);
  }
  roots.sort(cmp);

  return roots;
}

export function colunaComentarioPerfilAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42703" || err?.code === "PGRST204") {
    return /perfil_id/i.test(mensagem);
  }
  return /comentarios\.perfil_id|column .*perfil_id.* does not exist|could not find the 'perfil_id' column/i.test(
    mensagem
  );
}

export function colunaComentarioBatalhaAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42703" || err?.code === "PGRST204") {
    return /batalha_id/i.test(mensagem);
  }
  return /comentarios\.batalha_id|column .*batalha_id.* does not exist|could not find the 'batalha_id' column/i.test(
    mensagem
  );
}

export async function carregarArvoreComentarios(opts: {
  campo: "album_id" | "perfil_id" | "batalha_id";
  alvoId: string;
  ordem: "recentes" | "antigos" | "relevantes";
}): Promise<
  | { ok: true; comentarios: ComentarioDTO[] }
  | { ok: false; erro: string; status: number }
> {
  const supabase = getSupabase();
  const { data: rows, error } = await supabase
    .from("comentarios")
    .select(
      "id, album_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado, padrinhos!padrinho_id(nome)"
    )
    .eq(opts.campo, opts.alvoId);

  if (error) {
    console.error(error);
    if (opts.campo === "perfil_id" && colunaComentarioPerfilAusente(error)) {
      return {
        ok: false,
        erro: "Rode supabase/migrate-comentarios-perfil.sql no banco para o mural do perfil.",
        status: 503,
      };
    }
    if (opts.campo === "batalha_id" && colunaComentarioBatalhaAusente(error)) {
      return {
        ok: false,
        erro: "Rode supabase/migrate-comentarios-batalha.sql no banco para o mural das batalhas.",
        status: 503,
      };
    }
    return { ok: false, erro: "Erro ao listar comentários.", status: 500 };
  }

  const ids = (rows ?? []).map((r) => r.id);
  const likesMap = new Map<string, { likes: number; dislikes: number }>();
  const meuVotoMap = new Map<string, 1 | -1>();
  const session = await getSession();

  if (ids.length) {
    const { data: reacoes } = await supabase
      .from("comentario_reacoes")
      .select("comentario_id, padrinho_id, valor")
      .in("comentario_id", ids);

    for (const r of reacoes ?? []) {
      const cur = likesMap.get(r.comentario_id) ?? {
        likes: 0,
        dislikes: 0,
      };
      if (r.valor === 1) cur.likes += 1;
      else if (r.valor === -1) cur.dislikes += 1;
      likesMap.set(r.comentario_id, cur);

      if (session && r.padrinho_id === session.sub) {
        meuVotoMap.set(r.comentario_id, r.valor as 1 | -1);
      }
    }
  }

  return {
    ok: true,
    comentarios: montarArvoreComentarios({
      rows: (rows ?? []) as unknown as ComentarioRow[],
      likesMap,
      meuVotoMap,
      session: session ? { sub: session.sub, jti: session.jti } : null,
      ordem: opts.ordem,
    }),
  };
}
