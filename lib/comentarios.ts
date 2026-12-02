import { scoreRelevancia } from "./markdown-lite";

export type ComentarioRow = {
  id: string;
  album_id: string;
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
