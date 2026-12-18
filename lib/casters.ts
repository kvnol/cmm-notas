import { getSupabase } from "@/lib/supabase";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";

export const ORIGENS_NOTA_CASTER = ["manual", "planilha", "transcricao"] as const;
export type OrigemNotaCaster = (typeof ORIGENS_NOTA_CASTER)[number];

export type NotaCaster = {
  id: string;
  nome: string;
  nota: number;
  padrinho_id: string | null;
  origem: OrigemNotaCaster;
  foto_url?: string | null;
  nickname?: string | null;
  href?: string | null;
};

export type NotaCasterInput = {
  nome: string;
  nota: number;
  padrinho_id?: string | null;
  origem?: OrigemNotaCaster;
};

export function colunaCastersAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42P01" || err?.code === "PGRST205") {
    return /album_notas_casters|eh_caster/i.test(mensagem);
  }
  return /album_notas_casters|eh_caster|column.*does not exist/i.test(mensagem);
}

/** Média arredondada a 1 casa (igual nota_podcast). */
export function mediaNotasCasters(notas: number[]): number | null {
  if (!notas.length) return null;
  const soma = notas.reduce((a, b) => a + b, 0);
  return Math.round((soma / notas.length) * 10) / 10;
}

export function normalizarNotaCasterInput(
  raw: NotaCasterInput
): NotaCasterInput | null {
  const nome = raw.nome.trim().slice(0, 80);
  if (!nome) return null;
  const nota = Math.round(Number(raw.nota) * 10) / 10;
  if (!Number.isFinite(nota) || nota < 0 || nota > 10) return null;
  const padrinho_id =
    typeof raw.padrinho_id === "string" && raw.padrinho_id.trim()
      ? raw.padrinho_id.trim()
      : null;
  const origem =
    raw.origem && ORIGENS_NOTA_CASTER.includes(raw.origem)
      ? raw.origem
      : "manual";
  return { nome, nota, padrinho_id, origem };
}

export async function carregarNotasCastersAlbum(
  albumId: string
): Promise<NotaCaster[]> {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("album_notas_casters")
      .select("id, nome, nota, padrinho_id, origem")
      .eq("album_id", albumId)
      .order("nota", { ascending: false });

    if (error) {
      if (!colunaCastersAusente(error)) console.error(error);
      return [];
    }

    const rows = data ?? [];
    const ids = [
      ...new Set(
        rows
          .map((r) => r.padrinho_id)
          .filter((id): id is string => typeof id === "string" && Boolean(id))
      ),
    ];

    const fotos = new Map<
      string,
      { foto_url: string | null; nickname: string | null }
    >();
    if (ids.length) {
      const { data: pads } = await supabase
        .from("padrinhos")
        .select("id, foto_url, nickname")
        .in("id", ids);
      for (const p of pads ?? []) {
        fotos.set(p.id, {
          foto_url: p.foto_url ?? null,
          nickname: p.nickname ?? null,
        });
      }
    }

    return rows.map((r) => {
      const pad = r.padrinho_id ? fotos.get(r.padrinho_id) : null;
      return {
        id: r.id,
        nome: r.nome,
        nota: Number(r.nota),
        padrinho_id: r.padrinho_id ?? null,
        origem: (r.origem as OrigemNotaCaster) || "manual",
        foto_url: pad?.foto_url ?? null,
        nickname: pad?.nickname ?? null,
        href: r.padrinho_id
          ? perfilHref(r.padrinho_id, pad?.nickname)
          : null,
      };
    });
  } catch (e) {
    console.error("[casters] carregar", e);
    return [];
  }
}

/** Marca padrinhos como casters (idempotente). */
export async function marcarPadrinhosComoCasters(
  ids: string[]
): Promise<void> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (!unicos.length) return;
  const { error } = await getSupabase()
    .from("padrinhos")
    .update({ eh_caster: true })
    .in("id", unicos);
  if (error && !colunaCastersAusente(error)) {
    console.error("[casters] marcar", error);
  }
}

/**
 * Substitui todas as notas de casters do álbum e recalcula `nota_podcast`
 * quando há pelo menos uma nota.
 */
export async function salvarNotasCastersAlbum(opts: {
  albumId: string;
  notas: NotaCasterInput[];
}): Promise<{ ok: true; media: number | null } | { ok: false; erro: string }> {
  const normalizadas: NotaCasterInput[] = [];
  const vistosPadrinho = new Set<string>();
  const vistosNome = new Set<string>();

  for (const raw of opts.notas) {
    const n = normalizarNotaCasterInput(raw);
    if (!n) {
      return { ok: false, erro: "Nota ou nome de caster inválido." };
    }
    if (n.padrinho_id) {
      if (vistosPadrinho.has(n.padrinho_id)) {
        return { ok: false, erro: "Padrinho repetido nas notas de casters." };
      }
      vistosPadrinho.add(n.padrinho_id);
    } else {
      const key = n.nome.toLowerCase();
      if (vistosNome.has(key)) {
        return { ok: false, erro: "Nome de caster repetido." };
      }
      vistosNome.add(key);
    }
    normalizadas.push(n);
  }

  const supabase = getSupabase();
  const { error: delErr } = await supabase
    .from("album_notas_casters")
    .delete()
    .eq("album_id", opts.albumId);

  if (delErr) {
    if (colunaCastersAusente(delErr)) {
      return {
        ok: false,
        erro: "Tabela de notas de casters ainda não existe. Rode a migration.",
      };
    }
    console.error(delErr);
    return { ok: false, erro: "Erro ao atualizar notas de casters." };
  }

  if (normalizadas.length) {
    const agora = new Date().toISOString();
    const { error: insErr } = await supabase.from("album_notas_casters").insert(
      normalizadas.map((n) => ({
        album_id: opts.albumId,
        padrinho_id: n.padrinho_id ?? null,
        nome: n.nome,
        nota: n.nota,
        origem: n.origem ?? "manual",
        atualizado_em: agora,
      }))
    );
    if (insErr) {
      console.error(insErr);
      return { ok: false, erro: "Erro ao salvar notas de casters." };
    }

    await marcarPadrinhosComoCasters(
      normalizadas
        .map((n) => n.padrinho_id)
        .filter((id): id is string => Boolean(id))
    );
  }

  const media = mediaNotasCasters(normalizadas.map((n) => n.nota));
  if (media != null) {
    const { error: updErr } = await supabase
      .from("albuns")
      .update({
        nota_podcast: media,
        atualizado_em: new Date().toISOString(),
      })
      .eq("id", opts.albumId);
    if (updErr) {
      console.error(updErr);
      return { ok: false, erro: "Notas salvas, mas falhou ao atualizar a média." };
    }
  }

  return { ok: true, media };
}

export async function buscarPadrinhosParaCaster(
  q: string,
  limite = 12
): Promise<{ id: string; nome: string; nickname: string | null }[]> {
  const termo = q.trim();
  if (termo.length < 2) return [];
  try {
    const supabase = getSupabase();
    const seguro = termo.replace(/[%_,]/g, " ").trim();
    if (seguro.length < 2) return [];
    const like = `%${seguro}%`;
    const { data, error } = await supabase
      .from("padrinhos")
      .select("id, nome, nickname")
      .eq("ativo", true)
      .ilike("nome", like)
      .order("nome", { ascending: true })
      .limit(limite);

    if (error) {
      if (!colunaCastersAusente(error)) console.error(error);
      return [];
    }

    return (data ?? []).map((p) => ({
      id: p.id,
      nome: p.nome,
      nickname: p.nickname ?? null,
    }));
  } catch (e) {
    console.error("[casters] buscar", e);
    return [];
  }
}
