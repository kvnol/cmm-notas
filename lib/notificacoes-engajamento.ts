import { nomeRodada } from "@/lib/batalhas";
import {
  calcularCompatibilidade,
  elegivelParaExtremos,
  normalizarNomeMusical,
} from "@/lib/compatibilidade";
import {
  criarNotificacao,
  jaNotificouRecentemente,
  notificarTodosPadrinhos,
  type TipoNotificacao,
} from "@/lib/notificacoes";
import {
  acharAlbumCatalogo,
  partirRotuloMusical,
  perfilHref,
  type AlbumCatalogoRef,
} from "@/lib/padrinhos-perfil-shared";
import { getSupabase } from "@/lib/supabase";

export function textoBatalhaNova(titulo: string): string {
  return `Nova batalha no ar: ${titulo}`;
}

export function textoBatalhaRodada(titulo: string, rodada: number): string {
  return `${nomeRodada(rodada)} da batalha ${titulo} está aberta`;
}

export function textoBatalhaEncerrada(titulo: string, campeao?: string): string {
  if (campeao) {
    return `A batalha ${titulo} encerrou. Campeão: ${campeao}`;
  }
  return `A batalha ${titulo} encerrou`;
}

export function textoBatalhaVenceu(item: string, titulo: string): string {
  return `${item} avançou na batalha ${titulo}`;
}

export function textoBatalhaEliminado(item: string, titulo: string): string {
  return `${item} foi eliminado na batalha ${titulo}`;
}

export function textoDiscussaoAlbum(autor: string, album: string): string {
  return `${autor} comentou em ${album}, que você já votou`;
}

export function textoCompatibilidade(nome: string, percentual: number): string {
  return `${nome} combinou ${percentual}% com você`;
}

export function textoTop5Comum(
  nome: string,
  item: string,
  tipo: string
): string {
  return `${nome} colocou ${item} no Top 5 de ${tipo} (você também tem)`;
}

export function textoRanking(
  album: string,
  recorte: string,
  antes: number,
  depois: number
): string {
  const direcao = depois < antes ? "subiu" : "desceu";
  const sufixo = recorte.trim() ? ` ${recorte.trim()}` : "";
  return `${album} ${direcao} no ranking${sufixo} (${antes}º → ${depois}º)`;
}

async function avisarSeNovo(opts: {
  destinatarioId: string;
  atorId: string;
  atorNome: string;
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  recursoId: string;
  horas: number;
}): Promise<void> {
  if (opts.destinatarioId === opts.atorId) return;
  const recente = await jaNotificouRecentemente({
    destinatarioId: opts.destinatarioId,
    tipo: opts.tipo,
    recursoId: opts.recursoId,
    horas: opts.horas,
  });
  if (recente) return;
  await criarNotificacao({
    destinatarioId: opts.destinatarioId,
    atorId: opts.atorId,
    atorNome: opts.atorNome,
    tipo: opts.tipo,
    texto: opts.texto,
    href: opts.href,
    recursoId: opts.recursoId,
  });
}

export async function notificarBatalhaNova(opts: {
  slug: string;
  titulo: string;
  criadorId: string;
}): Promise<void> {
  try {
    await notificarTodosPadrinhos({
      tipo: "batalha_nova",
      texto: textoBatalhaNova(opts.titulo),
      href: `/batalhas/${opts.slug}`,
      recursoId: opts.slug,
      atorId: opts.criadorId,
      atorNome: "Padrinhos CMM",
      excetoId: opts.criadorId,
    });
  } catch (e) {
    console.error("[notificacoes] batalha nova", e);
  }
}

export async function notificarBatalhaRodada(opts: {
  slug: string;
  titulo: string;
  criadorId: string;
  rodada: number;
  encerrada?: boolean;
  campeao?: string;
}): Promise<void> {
  try {
    const texto = opts.encerrada
      ? textoBatalhaEncerrada(opts.titulo, opts.campeao)
      : textoBatalhaRodada(opts.titulo, opts.rodada);
    await notificarTodosPadrinhos({
      tipo: "batalha_rodada",
      texto,
      href: `/batalhas/${opts.slug}`,
      recursoId: `${opts.slug}:rodada:${opts.encerrada ? "fim" : opts.rodada}`,
      atorId: opts.criadorId,
      atorNome: "Padrinhos CMM",
    });
  } catch (e) {
    console.error("[notificacoes] batalha rodada", e);
  }
}

export async function notificarBatalhaResultados(opts: {
  slug: string;
  titulo: string;
  criadorId: string;
  confrontos: Array<{
    confrontoId: string;
    vencedorId: string;
    candidatos: string[];
    titulos: Record<string, string>;
  }>;
}): Promise<void> {
  try {
    const supabase = getSupabase();
    for (const c of opts.confrontos) {
      const { data: votos } = await supabase
        .from("batalha_votos")
        .select("padrinho_id, item_id")
        .eq("confronto_id", c.confrontoId);
      const vistos = new Set<string>();
      for (const v of votos ?? []) {
        if (vistos.has(v.padrinho_id)) continue;
        vistos.add(v.padrinho_id);
        const ganhou = v.item_id === c.vencedorId;
        const item = c.titulos[v.item_id] ?? "o álbum";
        await avisarSeNovo({
          destinatarioId: v.padrinho_id,
          atorId: opts.criadorId,
          atorNome: "Padrinhos CMM",
          tipo: "batalha_resultado",
          texto: ganhou
            ? textoBatalhaVenceu(item, opts.titulo)
            : textoBatalhaEliminado(item, opts.titulo),
          href: `/batalhas/${opts.slug}`,
          recursoId: `${c.confrontoId}:${v.padrinho_id}`,
          horas: 72,
        });
      }
    }
  } catch (e) {
    console.error("[notificacoes] batalha resultado", e);
  }
}

export async function notificarDiscussaoAlbum(opts: {
  albumId: string;
  slug: string;
  rotulo: string;
  autorId: string;
  autorNome: string;
  comentarioId: string;
  excetoIds?: string[];
}): Promise<void> {
  try {
    const { data: votos } = await getSupabase()
      .from("votos")
      .select("padrinho_id")
      .eq("album_id", opts.albumId)
      .neq("padrinho_id", opts.autorId)
      .limit(80);
    const recurso = `album:${opts.albumId}:discussao`;
    const pular = new Set(opts.excetoIds ?? []);
    for (const v of votos ?? []) {
      if (pular.has(v.padrinho_id)) continue;
      await avisarSeNovo({
        destinatarioId: v.padrinho_id,
        atorId: opts.autorId,
        atorNome: opts.autorNome,
        tipo: "album_discussao",
        texto: textoDiscussaoAlbum(opts.autorNome, opts.rotulo),
        href: `/album/${opts.slug}#comentario-${opts.comentarioId}`,
        recursoId: recurso,
        horas: 8,
      });
    }
  } catch (e) {
    console.error("[notificacoes] discussão", e);
  }
}

type Tops = {
  top_bandas: string[];
  top_albuns: string[];
  top_musicas: string[];
};

async function carregarCatalogoAlbuns(): Promise<AlbumCatalogoRef[]> {
  const out: AlbumCatalogoRef[] = [];
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const { data, error } = await getSupabase()
      .from("albuns")
      .select("slug, banda, album, generos")
      .eq("ativo", true)
      .range(from, from + pageSize - 1);
    if (error || !data?.length) break;
    for (const row of data) {
      if (row.slug && row.banda && row.album) {
        out.push({
          slug: row.slug,
          banda: row.banda,
          album: row.album,
          generos: Array.isArray(row.generos)
            ? row.generos.filter(
                (g: unknown): g is string =>
                  typeof g === "string" && g.trim().length > 0
              )
            : [],
        });
      }
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return out;
}

function chaveBanda(valor: string): string {
  return normalizarNomeMusical(valor);
}

function chaveAlbum(valor: string): string {
  const p = partirRotuloMusical(valor);
  return `${normalizarNomeMusical(p.artista)}|${normalizarNomeMusical(p.titulo ?? valor)}`;
}

export async function notificarEngajamentoTops(opts: {
  autorId: string;
  autorNome: string;
  antes: Tops;
  depois: Tops;
}): Promise<void> {
  try {
    const supabase = getSupabase();
    const { data: outros } = await supabase
      .from("padrinhos")
      .select("id, nome, top_bandas, top_albuns, top_musicas")
      .eq("ativo", true)
      .neq("id", opts.autorId)
      .limit(150);
    if (!outros?.length) return;

    const catalogo = await carregarCatalogoAlbuns();
    const eu = {
      top_bandas: opts.depois.top_bandas,
      top_albuns: opts.depois.top_albuns,
      top_musicas: opts.depois.top_musicas,
      albuns: [] as { slug: string; banda: string; album: string; nota: number }[],
      top_albuns_slug: opts.depois.top_albuns.map(
        (item) => acharAlbumCatalogo(item, catalogo)?.slug ?? null
      ),
    };

    let enviados = 0;
    for (const outro of outros) {
      if (enviados >= 25) break;
      const tops: Tops = {
        top_bandas: Array.isArray(outro.top_bandas)
          ? (outro.top_bandas as string[])
          : [],
        top_albuns: Array.isArray(outro.top_albuns)
          ? (outro.top_albuns as string[])
          : [],
        top_musicas: Array.isArray(outro.top_musicas)
          ? (outro.top_musicas as string[])
          : [],
      };
      const alvo = {
        ...tops,
        albuns: [] as { slug: string; banda: string; album: string; nota: number }[],
        top_albuns_slug: tops.top_albuns.map(
          (item) => acharAlbumCatalogo(item, catalogo)?.slug ?? null
        ),
      };
      const comp = calcularCompatibilidade(eu, alvo, catalogo);
      if (comp && elegivelParaExtremos(comp) && comp.percentual >= 60) {
        await avisarSeNovo({
          destinatarioId: outro.id,
          atorId: opts.autorId,
          atorNome: opts.autorNome,
          tipo: "compatibilidade",
          texto: textoCompatibilidade(opts.autorNome, comp.percentual),
          href: perfilHref(opts.autorId),
          recursoId: `comp:${[opts.autorId, outro.id].sort().join(":")}`,
          horas: 24 * 7,
        });
        enviados += 1;
      }

      const novasBandas = opts.depois.top_bandas.filter(
        (b) => !opts.antes.top_bandas.some((x) => chaveBanda(x) === chaveBanda(b))
      );
      const novasAlbuns = opts.depois.top_albuns.filter(
        (b) => !opts.antes.top_albuns.some((x) => chaveAlbum(x) === chaveAlbum(b))
      );

      for (const banda of novasBandas) {
        if (enviados >= 25) break;
        const tem = tops.top_bandas.some(
          (x) => chaveBanda(x) === chaveBanda(banda)
        );
        if (!tem) continue;
        await avisarSeNovo({
          destinatarioId: outro.id,
          atorId: opts.autorId,
          atorNome: opts.autorNome,
          tipo: "top5_comum",
          texto: textoTop5Comum(opts.autorNome, banda, "bandas"),
          href: perfilHref(opts.autorId),
          recursoId: `top5:${outro.id}:bandas:${chaveBanda(banda).slice(0, 40)}`,
          horas: 24 * 7,
        });
        enviados += 1;
      }
      for (const album of novasAlbuns) {
        if (enviados >= 25) break;
        const tem = tops.top_albuns.some(
          (x) => chaveAlbum(x) === chaveAlbum(album)
        );
        if (!tem) continue;
        await avisarSeNovo({
          destinatarioId: outro.id,
          atorId: opts.autorId,
          atorNome: opts.autorNome,
          tipo: "top5_comum",
          texto: textoTop5Comum(opts.autorNome, album, "álbuns"),
          href: perfilHref(opts.autorId),
          recursoId: `top5:${outro.id}:albuns:${chaveAlbum(album).slice(0, 40)}`,
          horas: 24 * 7,
        });
        enviados += 1;
      }
    }
  } catch (e) {
    console.error("[notificacoes] tops", e);
  }
}

function colunaRankingAusente(err: { message?: string; code?: string } | null) {
  const m = err?.message ?? "";
  return /ranking_posicoes/i.test(m) || err?.code === "42P01";
}

const MIN_VOTOS_RANKING_GERAL = 5;

function ordenarPorMediaDesc(
  rows: { id: string; media_padrinhos?: number | string | null }[]
): typeof rows {
  return [...rows].sort((a, b) => {
    const da = Number(a.media_padrinhos ?? 0);
    const db = Number(b.media_padrinhos ?? 0);
    return db - da;
  });
}

async function posicaoNoRecorte(
  recorteCampo: "ano" | "genero" | "geral",
  valor: string | number | null,
  albumId: string
): Promise<number | null> {
  const supabase = getSupabase();
  let query = supabase
    .from("albuns_com_stats")
    .select("id, media_padrinhos, qtd_votos")
    .eq("ativo", true)
    .not("media_padrinhos", "is", null);
  if (recorteCampo === "ano") {
    query = query.eq("ano", valor);
  } else if (recorteCampo === "genero") {
    query = query.contains("generos", [String(valor)]);
  } else {
    query = query.gte("qtd_votos", MIN_VOTOS_RANKING_GERAL);
  }
  let { data, error } = await query;
  if (error && recorteCampo === "genero") {
    const fallback = await supabase
      .from("albuns_com_stats")
      .select("id, media_padrinhos, qtd_votos")
      .eq("ativo", true)
      .not("media_padrinhos", "is", null)
      .eq("genero", valor);
    data = fallback.data;
    error = fallback.error;
  }
  if (error || !data?.length) return null;
  const ordenados = ordenarPorMediaDesc(data);
  const idx = ordenados.findIndex((a) => a.id === albumId);
  return idx < 0 ? null : idx + 1;
}

export async function notificarRankingSeMudou(opts: {
  albumId: string;
  slug: string;
  rotulo: string;
  ano: number | null;
  genero: string | null;
  autorId: string;
}): Promise<void> {
  try {
    const recortes: { chave: string; rotulo: string; pos: number | null }[] =
      [];
    recortes.push({
      chave: "geral",
      rotulo: "geral",
      pos: await posicaoNoRecorte("geral", null, opts.albumId),
    });
    if (opts.ano) {
      recortes.push({
        chave: `ano:${opts.ano}`,
        rotulo: `de ${opts.ano}`,
        pos: await posicaoNoRecorte("ano", opts.ano, opts.albumId),
      });
    }
    if (opts.genero?.trim()) {
      recortes.push({
        chave: `genero:${opts.genero.trim()}`,
        rotulo: `de ${opts.genero.trim()}`,
        pos: await posicaoNoRecorte("genero", opts.genero.trim(), opts.albumId),
      });
    }

    const supabase = getSupabase();
    const { data: votantes } = await supabase
      .from("votos")
      .select("padrinho_id")
      .eq("album_id", opts.albumId)
      .neq("padrinho_id", opts.autorId)
      .limit(80);

    for (const r of recortes) {
      if (r.pos == null) continue;
      const atual = await supabase
        .from("ranking_posicoes")
        .select("posicao")
        .eq("recorte", r.chave)
        .eq("album_id", opts.albumId)
        .maybeSingle();
      if (atual.error && colunaRankingAusente(atual.error)) return;
      const antes = atual.data?.posicao ?? null;
      await supabase.from("ranking_posicoes").upsert(
        {
          recorte: r.chave,
          album_id: opts.albumId,
          posicao: r.pos,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "recorte,album_id" }
      );
      if (antes == null || antes === r.pos) continue;
      for (const v of votantes ?? []) {
        await avisarSeNovo({
          destinatarioId: v.padrinho_id,
          atorId: opts.autorId,
          atorNome: "Padrinhos CMM",
          tipo: "ranking_movimento",
          texto: textoRanking(opts.rotulo, r.rotulo, antes, r.pos),
          href: "/ranking",
          recursoId: `${opts.albumId}:${r.chave}`,
          horas: 24,
        });
      }
    }
  } catch (e) {
    console.error("[notificacoes] ranking", e);
  }
}
