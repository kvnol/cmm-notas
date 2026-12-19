import { notificarCasterPrograma } from "@/lib/notificacoes";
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
  confirmado_em?: string | null;
  confirmado_por?: string | null;
  trecho_inicio_seg?: number | null;
};

export type NotaCasterInput = {
  nome: string;
  nota: number;
  padrinho_id?: string | null;
  origem?: OrigemNotaCaster;
  trecho_inicio_seg?: number | null;
};

export function colunaConfirmacaoCasterAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  return /confirmado_em|confirmado_por|trecho_inicio_seg/i.test(mensagem);
}

export function notaCasterConfirmada(n: {
  confirmado_em?: string | null;
  origem?: string | null;
}): boolean {
  if (n.confirmado_em) return true;
  // Sem a coluna nova, notas manuais/planilha já entram no público.
  return n.confirmado_em === undefined && n.origem !== "transcricao";
}

export function colunaCastersAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  const code = err?.code ?? "";
  // Não confundir 42501 (permission denied) com tabela ausente.
  if (code === "42501" || /permission denied/i.test(mensagem)) return false;
  // 42P01 / PGRST205 = relação inexistente ou fora do schema cache
  if (code === "42P01" || code === "PGRST205") {
    return /album_notas_casters|eh_caster/i.test(mensagem) || !mensagem;
  }
  return (
    /relation ["']?.*album_notas_casters["']? does not exist/i.test(mensagem) ||
    /Could not find the table ['"]public\.album_notas_casters['"]/i.test(
      mensagem
    ) ||
    /column ["']?eh_caster["']? of relation .* does not exist/i.test(mensagem)
  );
}

function mensagemErroCasters(
  err: { message?: string; code?: string; hint?: string } | null | undefined
): string {
  const msg = err?.message ?? "erro desconhecido";
  if (err?.code === "42501" || /permission denied/i.test(msg)) {
    return `Sem permissão na tabela de casters. No SQL Editor rode: grant select, insert, update, delete on table public.album_notas_casters to anon, authenticated, service_role; (${msg})`;
  }
  if (colunaCastersAusente(err)) {
    return `Tabela de casters invisível na API. Rode a migration e: notify pgrst, 'reload schema'; (${msg})`;
  }
  return msg;
}

/**
 * Média com 1 casa decimal, sempre arredondando para cima
 * (ex.: 7,28 → 7,3; 8,31 → 8,4).
 */
export function mediaNotasCasters(notas: number[]): number | null {
  if (!notas.length) return null;
  const soma = notas.reduce((a, b) => a + b, 0);
  const media = soma / notas.length;
  // -1e-9 evita 7,20 virar 7,3 por ruído de float
  return Math.ceil(media * 10 - 1e-9) / 10;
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
  const trecho =
    raw.trecho_inicio_seg == null || raw.trecho_inicio_seg === undefined
      ? null
      : Math.round(Number(raw.trecho_inicio_seg));
  const trecho_inicio_seg =
    trecho != null && Number.isFinite(trecho) && trecho >= 0 ? trecho : null;
  return { nome, nota, padrinho_id, origem, trecho_inicio_seg };
}

export async function carregarNotasCastersAlbum(
  albumId: string,
  opts?: { incluirPendentes?: boolean }
): Promise<NotaCaster[]> {
  try {
    const supabase = getSupabase();
    const completa = await supabase
      .from("album_notas_casters")
      .select(
        "id, nome, nota, padrinho_id, origem, confirmado_em, confirmado_por, trecho_inicio_seg"
      )
      .eq("album_id", albumId)
      .order("nota", { ascending: false });

    let rows: Array<Record<string, unknown>> = [];
    if (completa.error && colunaConfirmacaoCasterAusente(completa.error)) {
      const legado = await supabase
        .from("album_notas_casters")
        .select("id, nome, nota, padrinho_id, origem")
        .eq("album_id", albumId)
        .order("nota", { ascending: false });
      if (legado.error) {
        if (!colunaCastersAusente(legado.error)) console.error(legado.error);
        return [];
      }
      rows = (legado.data ?? []) as Array<Record<string, unknown>>;
    } else if (completa.error) {
      if (!colunaCastersAusente(completa.error)) console.error(completa.error);
      return [];
    } else {
      rows = (completa.data ?? []) as Array<Record<string, unknown>>;
    }
    if (!opts?.incluirPendentes) {
      rows = rows.filter((r) =>
        notaCasterConfirmada({
          confirmado_em:
            "confirmado_em" in r ? (r.confirmado_em as string | null) : undefined,
          origem: r.origem as string | null,
        })
      );
    }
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
      const padrinhoId =
        typeof r.padrinho_id === "string" && r.padrinho_id
          ? r.padrinho_id
          : null;
      const pad = padrinhoId ? fotos.get(padrinhoId) : null;
      return {
        id: String(r.id),
        nome: String(r.nome ?? ""),
        nota: Number(r.nota),
        padrinho_id: padrinhoId,
        origem: (r.origem as OrigemNotaCaster) || "manual",
        foto_url: pad?.foto_url ?? null,
        nickname: pad?.nickname ?? null,
        href: padrinhoId ? perfilHref(padrinhoId, pad?.nickname) : null,
        confirmado_em:
          "confirmado_em" in r ? ((r.confirmado_em as string | null) ?? null) : null,
        confirmado_por:
          "confirmado_por" in r
            ? ((r.confirmado_por as string | null) ?? null)
            : null,
        trecho_inicio_seg:
          "trecho_inicio_seg" in r && r.trecho_inicio_seg != null
            ? Number(r.trecho_inicio_seg)
            : null,
      };
    });
  } catch (e) {
    console.error("[casters] carregar", e);
    return [];
  }
}

/** Quantos álbuns/episódios o padrinho aparece como caster. */
export async function contarProgramasCaster(
  padrinhoId: string
): Promise<number> {
  try {
    const comConfirmacao = await getSupabase()
      .from("album_notas_casters")
      .select("id", { count: "exact", head: true })
      .eq("padrinho_id", padrinhoId)
      .not("confirmado_em", "is", null);
    if (!comConfirmacao.error) return comConfirmacao.count ?? 0;
    if (!colunaConfirmacaoCasterAusente(comConfirmacao.error)) {
      if (
        !colunaCastersAusente(comConfirmacao.error) &&
        comConfirmacao.error.code !== "42501"
      ) {
        console.error("[casters] count", comConfirmacao.error);
      }
      return 0;
    }
    const { count, error } = await getSupabase()
      .from("album_notas_casters")
      .select("id", { count: "exact", head: true })
      .eq("padrinho_id", padrinhoId);
    if (error) {
      if (!colunaCastersAusente(error) && error.code !== "42501") {
        console.error("[casters] count", error);
      }
      return 0;
    }
    return count ?? 0;
  } catch {
    return 0;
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

export async function definirEhCaster(
  padrinhoId: string,
  ehCaster: boolean
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { error } = await getSupabase()
    .from("padrinhos")
    .update({ eh_caster: ehCaster })
    .eq("id", padrinhoId);
  if (error) {
    console.error(error);
    return { ok: false, erro: mensagemErroCasters(error) };
  }
  return { ok: true };
}

export type NotaCasterOrfa = {
  id: string;
  nome: string;
  nota: number;
  album_id: string;
  album_slug: string | null;
  album_rotulo: string | null;
};

/** Notas de caster sem padrinho (texto puro), opcionalmente filtradas por nome. */
export async function listarNotasCastersOrfas(opts?: {
  nome?: string;
  limite?: number;
}): Promise<NotaCasterOrfa[]> {
  try {
    const supabase = getSupabase();
    let query = supabase
      .from("album_notas_casters")
      .select("id, nome, nota, album_id")
      .is("padrinho_id", null)
      .order("nome", { ascending: true })
      .limit(opts?.limite ?? 100);

    const nome = opts?.nome?.trim();
    if (nome) {
      query = query.ilike("nome", nome);
    }

    const { data, error } = await query;
    if (error) {
      if (!colunaCastersAusente(error)) console.error(error);
      return [];
    }

    const rows = data ?? [];
    const albumIds = [...new Set(rows.map((r) => r.album_id))];
    const albuns = new Map<
      string,
      { slug: string; banda: string; album: string }
    >();
    if (albumIds.length) {
      const { data: abs } = await supabase
        .from("albuns")
        .select("id, slug, banda, album")
        .in("id", albumIds);
      for (const a of abs ?? []) {
        albuns.set(a.id, {
          slug: a.slug,
          banda: a.banda,
          album: a.album,
        });
      }
    }

    return rows.map((r) => {
      const a = albuns.get(r.album_id);
      return {
        id: r.id,
        nome: r.nome,
        nota: Number(r.nota),
        album_id: r.album_id,
        album_slug: a?.slug ?? null,
        album_rotulo: a ? `${a.banda} — ${a.album}` : null,
      };
    });
  } catch (e) {
    console.error("[casters] orfas", e);
    return [];
  }
}

/**
 * Mescla notas de texto puro com um padrinho cadastrado.
 * - Por `notaIds`: vincula essas linhas.
 * - Sem ids: vincula todas as órfãs cujo nome bate (case-insensitive) com o do padrinho
 *   (ou com `nome` informado).
 */
export async function mesclarNotasCastersComPadrinho(opts: {
  padrinhoId: string;
  notaIds?: string[];
  /** Nome livre a casar quando não há notaIds (default: nome do padrinho). */
  nome?: string;
}): Promise<
  { ok: true; qtd: number; ignoradas: number } | { ok: false; erro: string }
> {
  const supabase = getSupabase();
  const { data: pad, error: padErr } = await supabase
    .from("padrinhos")
    .select("id, nome")
    .eq("id", opts.padrinhoId)
    .maybeSingle();

  if (padErr || !pad) {
    return { ok: false, erro: "Padrinho não encontrado." };
  }

  let candidatas: { id: string; album_id: string; nome: string }[] = [];

  if (opts.notaIds?.length) {
    const { data, error } = await supabase
      .from("album_notas_casters")
      .select("id, album_id, nome, padrinho_id")
      .in("id", opts.notaIds);
    if (error) {
      if (colunaCastersAusente(error)) {
        return {
          ok: false,
          erro: mensagemErroCasters(error),
        };
      }
      console.error(error);
      return { ok: false, erro: "Erro ao buscar notas para mesclar." };
    }
    candidatas = (data ?? [])
      .filter((r) => !r.padrinho_id)
      .map((r) => ({ id: r.id, album_id: r.album_id, nome: r.nome }));
  } else {
    const alvo = (opts.nome?.trim() || pad.nome).trim();
    const { data, error } = await supabase
      .from("album_notas_casters")
      .select("id, album_id, nome, padrinho_id")
      .is("padrinho_id", null)
      .ilike("nome", alvo);
    if (error) {
      if (colunaCastersAusente(error) || error.code === "42501") {
        return {
          ok: false,
          erro: mensagemErroCasters(error),
        };
      }
      console.error(error);
      return { ok: false, erro: "Erro ao buscar notas órfãs." };
    }
    candidatas = (data ?? []).map((r) => ({
      id: r.id,
      album_id: r.album_id,
      nome: r.nome,
    }));
  }

  if (!candidatas.length) {
    return { ok: true, qtd: 0, ignoradas: 0 };
  }

  // Álbuns onde o padrinho já tem nota de caster — não sobrescreve
  const albumIds = [...new Set(candidatas.map((c) => c.album_id))];
  const { data: jaTem } = await supabase
    .from("album_notas_casters")
    .select("album_id")
    .eq("padrinho_id", opts.padrinhoId)
    .in("album_id", albumIds);
  const ocupados = new Set((jaTem ?? []).map((r) => r.album_id));

  let qtd = 0;
  let ignoradas = 0;
  const vinculados: string[] = [];
  const agora = new Date().toISOString();

  for (const c of candidatas) {
    if (ocupados.has(c.album_id)) {
      ignoradas += 1;
      continue;
    }
    const { error } = await supabase
      .from("album_notas_casters")
      .update({
        padrinho_id: opts.padrinhoId,
        nome: pad.nome,
        atualizado_em: agora,
      })
      .eq("id", c.id)
      .is("padrinho_id", null);
    if (error) {
      console.error(error);
      ignoradas += 1;
      continue;
    }
    ocupados.add(c.album_id);
    vinculados.push(c.album_id);
    qtd += 1;
  }

  if (qtd > 0) {
    await marcarPadrinhosComoCasters([opts.padrinhoId]);
    await notificarCastersEmAlbuns(opts.padrinhoId, vinculados);
  }

  return { ok: true, qtd, ignoradas };
}

async function notificarCastersEmAlbuns(
  padrinhoId: string,
  albumIds: string[]
): Promise<void> {
  if (!albumIds.length) return;
  const supabase = getSupabase();
  const { data: notas } = await supabase
    .from("album_notas_casters")
    .select("album_id, nota")
    .eq("padrinho_id", padrinhoId)
    .in("album_id", albumIds);
  const { data: albuns } = await supabase
    .from("albuns")
    .select("id, slug, banda, album")
    .in("id", albumIds);
  const porAlbum = new Map(
    (albuns ?? []).map((a) => [a.id, a] as const)
  );
  for (const n of notas ?? []) {
    const a = porAlbum.get(n.album_id);
    if (!a?.slug) continue;
    await notificarCasterPrograma({
      padrinhoId,
      albumSlug: a.slug,
      banda: a.banda,
      album: a.album,
      nota: Number(n.nota),
    });
  }
}

/**
 * Substitui todas as notas de casters do álbum e recalcula `nota_podcast`
 * quando há pelo menos uma nota.
 */
export async function salvarNotasCastersAlbum(opts: {
  albumId: string;
  notas: NotaCasterInput[];
  /** Quem confirmou as notas manuais no admin. */
  confirmadoPor?: string | null;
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

  const antesCompleta = await supabase
    .from("album_notas_casters")
    .select("padrinho_id, confirmado_em")
    .eq("album_id", opts.albumId)
    .not("padrinho_id", "is", null);
  let antesRows: { padrinho_id: string | null }[] | null = antesCompleta.data;
  if (antesCompleta.error && colunaConfirmacaoCasterAusente(antesCompleta.error)) {
    const legado = await supabase
      .from("album_notas_casters")
      .select("padrinho_id")
      .eq("album_id", opts.albumId)
      .not("padrinho_id", "is", null);
    antesRows = legado.data;
  }
  const padrinhosAntes = new Set(
    (antesRows ?? [])
      .map((r) => r.padrinho_id as string | null)
      .filter((id): id is string => Boolean(id))
  );

  const { error: delErr } = await supabase
    .from("album_notas_casters")
    .delete()
    .eq("album_id", opts.albumId);

  if (delErr) {
    console.error("[casters] delete", delErr);
    return { ok: false, erro: mensagemErroCasters(delErr) };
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
        trecho_inicio_seg: n.trecho_inicio_seg ?? null,
        // Salvar no admin confirma a linha (inclusive proposta de transcrição).
        confirmado_em: agora,
        confirmado_por: opts.confirmadoPor ?? null,
      }))
    );
    if (insErr && colunaConfirmacaoCasterAusente(insErr)) {
      const retry = await supabase.from("album_notas_casters").insert(
        normalizadas.map((n) => ({
          album_id: opts.albumId,
          padrinho_id: n.padrinho_id ?? null,
          nome: n.nome,
          nota: n.nota,
          origem: n.origem ?? "manual",
          atualizado_em: agora,
        }))
      );
      if (retry.error) {
        console.error("[casters] insert", retry.error);
        return { ok: false, erro: mensagemErroCasters(retry.error) };
      }
    } else if (insErr) {
      console.error("[casters] insert", insErr);
      return { ok: false, erro: mensagemErroCasters(insErr) };
    }

    const padrinhosNovos = normalizadas
      .map((n) => n.padrinho_id)
      .filter((id): id is string => Boolean(id));

    await marcarPadrinhosComoCasters(padrinhosNovos);

    const { data: album } = await supabase
      .from("albuns")
      .select("slug, banda, album")
      .eq("id", opts.albumId)
      .maybeSingle();

    if (album?.slug) {
      for (const n of normalizadas) {
        if (!n.padrinho_id) continue;
        if (padrinhosAntes.has(n.padrinho_id)) continue;
        await notificarCasterPrograma({
          padrinhoId: n.padrinho_id,
          albumSlug: album.slug,
          banda: album.banda,
          album: album.album,
          nota: n.nota,
        });
      }
    }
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
