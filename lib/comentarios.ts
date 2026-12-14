import { papelDoPadrinho } from "@/lib/admin-auth";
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
  fixado_em?: string | null;
  padrinhos?: { nome: string } | null;
};

export type ComentarioDTO = {
  id: string;
  parent_id: string | null;
  texto: string;
  padrinho_id: string;
  padrinho_nome: string;
  /** Nota do padrinho no álbum (só em comentários de álbum). */
  nota: number | null;
  criado_em: string;
  atualizado_em: string;
  editado: boolean;
  fixado: boolean;
  likes: number;
  dislikes: number;
  respostas_count: number;
  score: number;
  meu_voto: 1 | -1 | null;
  pode_editar: boolean;
  pode_fixar: boolean;
  respostas: ComentarioDTO[];
};

export function colunaComentarioFixadoAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42703" || err?.code === "PGRST204") {
    return /fixado_em/i.test(mensagem);
  }
  return /comentarios\.fixado_em|column .*fixado_em.* does not exist|could not find the 'fixado_em' column/i.test(
    mensagem
  );
}

export async function podeFixarNoAlvo(opts: {
  campo: "album_id" | "perfil_id" | "batalha_id";
  alvoId: string;
  sessionSub: string | null | undefined;
}): Promise<boolean> {
  if (!opts.sessionSub) return false;
  if (opts.campo === "perfil_id") {
    return opts.sessionSub === opts.alvoId;
  }
  const papel = await papelDoPadrinho(opts.sessionSub);
  return papel === "admin" || papel === "editor";
}

export function montarArvoreComentarios(input: {
  rows: ComentarioRow[];
  likesMap: Map<string, { likes: number; dislikes: number }>;
  meuVotoMap: Map<string, 1 | -1>;
  /** Nota do álbum por padrinho_id (comentários de álbum). */
  notasMap?: Map<string, number>;
  session: { sub: string; jti: string } | null;
  ordem: "recentes" | "antigos" | "relevantes";
  podeFixar?: boolean;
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
    const raiz = !r.parent_id;
    const notaRaw = input.notasMap?.get(r.padrinho_id);
    const nota =
      notaRaw != null && Number.isFinite(Number(notaRaw))
        ? Number(notaRaw)
        : null;
    return {
      id: r.id,
      parent_id: r.parent_id,
      texto: r.texto,
      padrinho_id: r.padrinho_id,
      padrinho_nome: p?.nome ?? "Padrinho",
      nota,
      criado_em: r.criado_em,
      atualizado_em: r.atualizado_em,
      editado: r.editado,
      fixado: Boolean(r.fixado_em),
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
      pode_fixar: Boolean(input.podeFixar && raiz),
      respostas: [],
    };
  };

  const byId = new Map<string, ComentarioDTO>();
  const fixadoEmById = new Map<string, string | null>();
  for (const r of input.rows) {
    byId.set(r.id, toDto(r));
    fixadoEmById.set(r.id, r.fixado_em ?? null);
  }

  const roots: ComentarioDTO[] = [];
  for (const dto of byId.values()) {
    if (dto.parent_id && byId.has(dto.parent_id)) {
      byId.get(dto.parent_id)!.respostas.push(dto);
    } else {
      roots.push(dto);
    }
  }

  const cmpOrdem = (a: ComentarioDTO, b: ComentarioDTO) => {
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

  const cmpRaiz = (a: ComentarioDTO, b: ComentarioDTO) => {
    if (a.fixado !== b.fixado) return a.fixado ? -1 : 1;
    if (a.fixado && b.fixado) {
      const fa = fixadoEmById.get(a.id);
      const fb = fixadoEmById.get(b.id);
      const ta = fa ? new Date(fa).getTime() : 0;
      const tb = fb ? new Date(fb).getTime() : 0;
      if (tb !== ta) return tb - ta;
    }
    return cmpOrdem(a, b);
  };

  for (const root of roots) {
    root.respostas.sort(cmpOrdem);
  }
  roots.sort(cmpRaiz);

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
  const selectBase =
    "id, album_id, padrinho_id, parent_id, texto, sessao_jti, criado_em, atualizado_em, editado, padrinhos!padrinho_id(nome)";
  const comFixado = await supabase
    .from("comentarios")
    .select(`${selectBase}, fixado_em`)
    .eq(opts.campo, opts.alvoId);

  let rows = comFixado.data as ComentarioRow[] | null;
  let error = comFixado.error;

  if (error && colunaComentarioFixadoAusente(error)) {
    const semFixado = await supabase
      .from("comentarios")
      .select(selectBase)
      .eq(opts.campo, opts.alvoId);
    rows = (semFixado.data as ComentarioRow[] | null) ?? null;
    error = semFixado.error;
  }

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

  const lista = rows ?? [];
  const ids = lista.map((r) => r.id);
  const likesMap = new Map<string, { likes: number; dislikes: number }>();
  const meuVotoMap = new Map<string, 1 | -1>();
  const notasMap = new Map<string, number>();
  const session = await getSession();
  const podeFixar = await podeFixarNoAlvo({
    campo: opts.campo,
    alvoId: opts.alvoId,
    sessionSub: session?.sub,
  });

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

  if (opts.campo === "album_id" && lista.length) {
    const padrinhoIds = [...new Set(lista.map((r) => r.padrinho_id))];
    const { data: votos } = await supabase
      .from("votos")
      .select("padrinho_id, nota")
      .eq("album_id", opts.alvoId)
      .in("padrinho_id", padrinhoIds);
    for (const v of votos ?? []) {
      const n = Number(v.nota);
      if (Number.isFinite(n)) notasMap.set(v.padrinho_id, n);
    }
  }

  return {
    ok: true,
    comentarios: montarArvoreComentarios({
      rows: lista,
      likesMap,
      meuVotoMap,
      notasMap: notasMap.size ? notasMap : undefined,
      session: session ? { sub: session.sub, jti: session.jti } : null,
      ordem: opts.ordem,
      podeFixar,
    }),
  };
}
