import { createHash } from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  colunaEdicaoAusente,
  encontrarAlbumExistente,
  slugDisponivel,
  type AlbumPlanilhaRef,
} from "./albuns-admin";
import { buscarCapa } from "./capas";
import { buscarMetadadosDeezer, mesclarGeneros } from "./enrichment";
import { parsePlanilha } from "./planilha";
import { gerarSlug, slugComEpisodio } from "./slug";
import { notificarNovosAlbuns } from "./notificacoes";
import { getSupabase } from "./supabase";

type AlbumExistente = AlbumPlanilhaRef & {
  id: string;
  nota_podcast: number;
  ativo: boolean;
};

export type SyncOrigem = "cron" | "manual";

export type SyncResultado = {
  hash: string;
  pulado: boolean;
  novos: number;
  atualizados: number;
  sem_mudanca: number;
  erros: number;
  desativados: number;
  capas_buscadas: number;
  capas_encontradas: number;
  sem_capa_restantes: number;
  metadata_buscada: number;
  metadata_com_ano: number;
  metadata_com_genero: number;
  sem_metadata_restantes: number;
  detalhes: Record<string, unknown>;
};

const DROPBOX_DEFAULT =
  "https://www.dropbox.com/scl/fi/p83fizpcqv6ijtl2dxcm1/Notas-CMM.xlsx?rlkey=w22jlrdkas1y6pdo2cslpw2lm&e=2&dl=1";

const MAX_CAPAS_POR_EXEC = 40;
const MAX_METADATA_POR_LOTE = 50;
const DIAS_RETRY_CAPA = 7;
const DIAS_RETRY_METADATA = 7;

function syncVerbose(): boolean {
  return process.env.SYNC_VERBOSE === "1";
}

function logSync(...args: unknown[]) {
  if (!syncVerbose()) return;
  console.log("[enrich]", ...args);
}

/** Na Vercel o sync tem teto de tempo — poucos lotes. Local pode enriquecer mais. */
function lotesMetadata(filaPesada: boolean): number {
  const naVercel = Boolean(process.env.VERCEL);
  if (naVercel) return filaPesada ? 2 : 1;
  return filaPesada ? 8 : 2;
}

function urlDownloadDropbox(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("dl", "1");
    return u.toString();
  } catch {
    return url.replace("dl=0", "dl=1");
  }
}

async function baixarPlanilha(): Promise<{ buffer: Buffer; origem: string }> {
  const envUrl = process.env.DROPBOX_XLSX_URL?.trim();
  const localPath = path.join(process.cwd(), "data", "Notas_CMM.xlsx");

  if (envUrl) {
    const url = urlDownloadDropbox(envUrl);
    const res = await fetch(url, { redirect: "follow", cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Falha ao baixar planilha (${res.status}).`);
    }
    const ct = res.headers.get("content-type") ?? "";
    const buf = Buffer.from(await res.arrayBuffer());
    // HTML em vez de binário = link inválido / página de login
    if (
      ct.includes("text/html") ||
      buf.slice(0, 15).toString("utf8").toLowerCase().includes("<!doctype") ||
      buf.slice(0, 5).toString("utf8").toLowerCase().includes("<html")
    ) {
      throw new Error(
        "A URL do Dropbox retornou HTML em vez do arquivo XLSX. Use dl=1 e um link público."
      );
    }
    // XLSX começa com PK (zip)
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
      throw new Error("Arquivo baixado não parece um XLSX válido.");
    }
    return { buffer: buf, origem: url };
  }

  // Fallback local
  try {
    const buffer = await fs.readFile(localPath);
    return { buffer, origem: localPath };
  } catch {
    // tenta URL padrão
    process.env.DROPBOX_XLSX_URL = DROPBOX_DEFAULT;
    return baixarPlanilha();
  }
}

function hashSha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function atribuirSlugs(
  linhas: ReturnType<typeof parsePlanilha>
): Array<ReturnType<typeof parsePlanilha>[number] & { slug: string }> {
  const usados = new Map<string, number>();
  const out: Array<
    ReturnType<typeof parsePlanilha>[number] & { slug: string }
  > = [];

  for (const linha of linhas) {
    let slug = gerarSlug(linha.banda, linha.album);
    if (usados.has(slug)) {
      slug = slugComEpisodio(slug, linha.episodio);
      // ainda colide? acrescenta sufixo
      let i = 2;
      let candidato = slug;
      while (usados.has(candidato)) {
        candidato = `${slug}-${i}`;
        i += 1;
      }
      slug = candidato;
    }
    usados.set(slug, 1);
    out.push({ ...linha, slug });
  }

  return out;
}

async function carregarAlbunsExistentes(
  supabase: ReturnType<typeof getSupabase>
): Promise<{ albuns: AlbumExistente[]; temIdentidade: boolean }> {
  const completas =
    "id, slug, episodio, banda, album, nota_podcast, ativo, planilha_slug, planilha_episodio, planilha_banda, planilha_album";
  const basicas = "id, slug, episodio, banda, album, nota_podcast, ativo";

  async function ler(colunas: string): Promise<{
    albuns: AlbumExistente[];
    error: { message?: string } | null;
  }> {
    const albuns: AlbumExistente[] = [];
    for (let inicio = 0; ; inicio += 1000) {
      const { data, error } = await supabase
        .from("albuns")
        .select(colunas)
        .range(inicio, inicio + 999);
      if (error) return { albuns, error };
      albuns.push(...((data ?? []) as unknown as AlbumExistente[]));
      if (!data || data.length < 1000) break;
    }
    return { albuns, error: null };
  }

  const completo = await ler(completas);
  if (!completo.error) {
    return { albuns: completo.albuns, temIdentidade: true };
  }
  if (!colunaEdicaoAusente(completo.error)) throw completo.error;

  const basico = await ler(basicas);
  if (basico.error) throw basico.error;
  return { albuns: basico.albuns, temIdentidade: false };
}

async function contarSemCapa(
  supabase: ReturnType<typeof getSupabase>
): Promise<number> {
  const { count } = await supabase
    .from("albuns")
    .select("id", { count: "exact", head: true })
    .eq("ativo", true)
    .is("capa_url", null);
  return count ?? 0;
}

async function processarCapasPendentes(
  supabase: ReturnType<typeof getSupabase>
): Promise<{
  buscadas: number;
  encontradas: number;
  sem_capa_restantes: number;
}> {
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_RETRY_CAPA);

  type CapaPendente = {
    id: string;
    banda: string;
    album: string;
    capa_tentada_em: string | null;
    editado_admin?: boolean;
  };

  // Só álbuns SEM capa (nunca rebaixa quem já tem capa_url)
  let consulta = await supabase
    .from("albuns")
    .select("id, banda, album, capa_tentada_em, editado_admin")
    .eq("ativo", true)
    .is("capa_url", null)
    .or(
      `capa_tentada_em.is.null,capa_tentada_em.lt.${limite.toISOString()}`
    )
    .order("episodio", { ascending: false, nullsFirst: false })
    .limit(MAX_CAPAS_POR_EXEC);

  if (consulta.error && colunaEdicaoAusente(consulta.error)) {
    consulta = (await supabase
      .from("albuns")
      .select("id, banda, album, capa_tentada_em")
      .eq("ativo", true)
      .is("capa_url", null)
      .or(
        `capa_tentada_em.is.null,capa_tentada_em.lt.${limite.toISOString()}`
      )
      .order("episodio", { ascending: false, nullsFirst: false })
      .limit(MAX_CAPAS_POR_EXEC)) as typeof consulta;
  }

  if (consulta.error) throw consulta.error;

  let buscadas = 0;
  let encontradas = 0;

  const pendentes = ((consulta.data ?? []) as CapaPendente[]).filter(
    (album) => !album.editado_admin
  );

  for (const album of pendentes) {
    buscadas += 1;
    const capa = await buscarCapa(album.banda, album.album);
    const update = capa
      ? {
          capa_url: capa.url,
          capa_fonte: capa.fonte,
          capa_tentada_em: new Date().toISOString(),
        }
      : {
          capa_tentada_em: new Date().toISOString(),
        };

    const { error: upErr } = await supabase
      .from("albuns")
      .update(update)
      .eq("id", album.id)
      .is("capa_url", null); // não sobrescreve capa já salva
    if (upErr) {
      console.error("Falha ao salvar capa", album.id, upErr);
      continue;
    }
    if (capa) encontradas += 1;
  }

  return {
    buscadas,
    encontradas,
    sem_capa_restantes: await contarSemCapa(supabase),
  };
}

async function contarSemMetadata(
  supabase: ReturnType<typeof getSupabase>
): Promise<{ incompletos: number; na_fila: number }> {
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_RETRY_METADATA);

  // Incompleto: sem ano, poucos gêneros ou sem ID Deezer (embed)
  // generos.eq.{} cobre vazio; álbuns com 1 tag genérica entram na fila de enrich via JS.
  const incompleto = "ano.is.null,generos.eq.{},deezer_album_id.is.null";
  const [incompletosRes, naFilaRes] = await Promise.all([
    supabase
      .from("albuns")
      .select("id", { count: "exact", head: true })
      .eq("ativo", true)
      .or(incompleto),
    supabase
      .from("albuns")
      .select("id", { count: "exact", head: true })
      .eq("ativo", true)
      .or(incompleto)
      .or(
        `metadata_tentada_em.is.null,metadata_tentada_em.lt.${limite.toISOString()}`
      ),
  ]);

  if (incompletosRes.error) console.error(incompletosRes.error);
  if (naFilaRes.error) console.error(naFilaRes.error);

  return {
    incompletos: incompletosRes.count ?? 0,
    na_fila: naFilaRes.count ?? 0,
  };
}

async function processarMetadataPendentes(
  supabase: ReturnType<typeof getSupabase>,
  opts?: { lotes?: number; ignorarRetry?: boolean }
): Promise<{
  buscadas: number;
  com_ano: number;
  com_genero: number;
  novos_ano: number;
  novos_genero: number;
  lotes: number;
  sem_metadata_restantes: number;
  na_fila: number;
  aguardando_retry: number;
}> {
  const maxLotes = Math.max(1, opts?.lotes ?? 1);
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_RETRY_METADATA);
  const processados = new Set<string>();

  let buscadas = 0;
  let com_ano = 0;
  let com_genero = 0;
  let novos_ano = 0;
  let novos_genero = 0;
  let lotesFeitos = 0;

  logSync(
    `metadados: até ${maxLotes} lote(s) × ${MAX_METADATA_POR_LOTE} álbuns` +
      (opts?.ignorarRetry ? " (ignorando janela de retry)" : "")
  );

  for (let lote = 0; lote < maxLotes; lote += 1) {
    // Falta ano/gênero + (nunca tentou OU passou a janela de retry)
    type MetadataPendente = {
      id: string;
      banda: string;
      album: string;
      ano: number | null;
      genero: string | null;
      generos: string[] | null;
      deezer_album_id: number | null;
      editado_admin?: boolean;
    };

    const campos = (comEdicao: boolean) =>
      comEdicao
        ? "id, banda, album, ano, genero, generos, deezer_album_id, editado_admin"
        : "id, banda, album, ano, genero, generos, deezer_album_id";

    const montarConsultaIncompleta = (comEdicao: boolean) => {
      let query = supabase
        .from("albuns")
        .select(campos(comEdicao))
        .eq("ativo", true)
        .or("ano.is.null,generos.eq.{},deezer_album_id.is.null")
        .order("metadata_tentada_em", { ascending: true, nullsFirst: true })
        .order("episodio", { ascending: false, nullsFirst: false })
        .limit(MAX_METADATA_POR_LOTE + processados.size);

      if (!opts?.ignorarRetry) {
        query = query.or(
          `metadata_tentada_em.is.null,metadata_tentada_em.lt.${limite.toISOString()}`
        );
      }
      return query;
    };

    /** Álbuns com poucas tags — candidatos a enriquecer via Discogs. */
    const montarConsultaGenerosFinos = (comEdicao: boolean) => {
      let query = supabase
        .from("albuns")
        .select(campos(comEdicao))
        .eq("ativo", true)
        .neq("generos", "{}")
        .order("metadata_tentada_em", { ascending: true, nullsFirst: true })
        .order("episodio", { ascending: false, nullsFirst: false })
        .limit(MAX_METADATA_POR_LOTE * 3 + processados.size);

      if (!opts?.ignorarRetry) {
        query = query.or(
          `metadata_tentada_em.is.null,metadata_tentada_em.lt.${limite.toISOString()}`
        );
      }
      return query;
    };

    let consulta = await montarConsultaIncompleta(true);
    if (consulta.error && colunaEdicaoAusente(consulta.error)) {
      consulta = await montarConsultaIncompleta(false);
    }
    if (consulta.error) throw consulta.error;

    const incompletos = (
      (consulta.data ?? []) as unknown as MetadataPendente[]
    ).filter((a) => !processados.has(a.id) && !a.editado_admin);

    let finos: MetadataPendente[] = [];
    if (incompletos.length < MAX_METADATA_POR_LOTE) {
      let consultaFinos = await montarConsultaGenerosFinos(true);
      if (consultaFinos.error && colunaEdicaoAusente(consultaFinos.error)) {
        consultaFinos = await montarConsultaGenerosFinos(false);
      }
      if (!consultaFinos.error) {
        finos = (
          (consultaFinos.data ?? []) as unknown as MetadataPendente[]
        ).filter((a) => {
          if (processados.has(a.id) || a.editado_admin) return false;
          if (incompletos.some((i) => i.id === a.id)) return false;
          const g = Array.isArray(a.generos)
            ? a.generos
            : a.genero
              ? [a.genero]
              : [];
          return g.length > 0 && g.length < 3;
        });
      }
    }

    const pendentes = [...incompletos, ...finos];
    if (!pendentes.length) {
      logSync("nenhum álbum pendente neste ciclo — encerrando metadados");
      break;
    }

    lotesFeitos += 1;
    const lote = pendentes.slice(0, MAX_METADATA_POR_LOTE);
    logSync(
      `lote ${lotesFeitos}/${maxLotes}: ${lote.length} álbum(ns)` +
        ` (${incompletos.length} incompletos + ${finos.length} com poucas tags na fila)`
    );

    for (let i = 0; i < lote.length; i += 1) {
      const album = lote[i]!;
      processados.add(album.id);
      buscadas += 1;
      const generosExistentes = Array.isArray(album.generos)
        ? (album.generos as string[])
        : album.genero
          ? [album.genero]
          : [];

      logSync(
        `(${i + 1}/${lote.length}) buscando ${album.banda} — ${album.album}` +
          ` | antes: ano=${album.ano ?? "—"} generos=[${generosExistentes.join(", ") || "—"}]` +
          ` deezer=${album.deezer_album_id ?? "—"}`
      );

      const meta = await buscarMetadadosDeezer(album.banda, album.album);
      const generosMerged = mesclarGeneros([
        generosExistentes,
        meta.generos,
      ]);
      const generosMudou =
        generosMerged.length !== generosExistentes.length ||
        generosMerged.some(
          (g, i) => g.toLowerCase() !== (generosExistentes[i] ?? "").toLowerCase()
        );

      const preenchimento: Record<string, unknown> = {
        metadata_tentada_em: new Date().toISOString(),
      };
      const mudancas: string[] = [];
      if (album.ano == null && meta.ano != null) {
        preenchimento.ano = meta.ano;
        mudancas.push(`ano — → ${meta.ano}`);
      }
      if (generosMudou && generosMerged.length > 0) {
        preenchimento.generos = generosMerged;
        preenchimento.genero = generosMerged[0] ?? null;
        mudancas.push(
          `generos [${generosExistentes.join(", ") || "—"}] → [${generosMerged.join(", ")}]`
        );
      }
      if (album.deezer_album_id == null && meta.deezer_album_id != null) {
        preenchimento.deezer_album_id = meta.deezer_album_id;
        mudancas.push(`deezer_id — → ${meta.deezer_album_id}`);
      }

      logSync(
        `  fontes: deezer_id=${meta.deezer_album_id ?? "—"} ano=${meta.ano ?? "—"}` +
          ` generos=[${meta.generos.join(", ") || "—"}]`
      );

      const { error: upErr } = await supabase
        .from("albuns")
        .update(preenchimento)
        .eq("id", album.id);

      if (upErr) {
        console.error("Falha ao salvar metadados", album.id, upErr);
        logSync(`  ERRO ao salvar: ${upErr.message ?? upErr}`);
        continue;
      }

      if (mudancas.length) {
        logSync(`  alterado: ${mudancas.join(" · ")}`);
      } else {
        logSync("  sem alteração de campos (só marcou metadata_tentada_em)");
      }

      const anoFinal = album.ano ?? meta.ano;
      const generosFinal = generosMudou ? generosMerged : generosExistentes;
      if (anoFinal != null) com_ano += 1;
      if (generosFinal.length) com_genero += 1;
      if (album.ano == null && meta.ano != null) novos_ano += 1;
      if (generosMudou && generosMerged.length > generosExistentes.length) {
        novos_genero += 1;
      }
    }
  }

  const fila = await contarSemMetadata(supabase);
  return {
    buscadas,
    com_ano,
    com_genero,
    novos_ano,
    novos_genero,
    lotes: lotesFeitos,
    sem_metadata_restantes: fila.incompletos,
    na_fila: fila.na_fila,
    aguardando_retry: Math.max(0, fila.incompletos - fila.na_fila),
  };
}

export async function sincronizarPlanilha(opts: {
  origem: SyncOrigem;
  forcar?: boolean;
}): Promise<SyncResultado> {
  const supabase = getSupabase();
  const { buffer } = await baixarPlanilha();
  const hash = hashSha256(buffer);

  if (!opts.forcar) {
    const { data: ultimo } = await supabase
      .from("sync_log")
      .select("hash_arquivo, erros")
      .order("executado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (
      ultimo?.hash_arquivo === hash &&
      (ultimo.erros ?? 0) === 0
    ) {
      // Planilha igual: foca na fila de metadados (vários lotes)
      const capas = await processarCapasPendentes(supabase);
      const metadata = await processarMetadataPendentes(supabase, {
        lotes: lotesMetadata(true),
        ignorarRetry: Boolean(opts.forcar),
      });
      const detalhes = {
        mensagem:
          "Hash idêntico ao último sync — planilha sem mudanças. Capas/metadados pendentes continuam.",
        capas,
        metadata,
      };
      await supabase.from("sync_log").insert({
        origem: opts.origem,
        hash_arquivo: hash,
        novos: 0,
        atualizados: 0,
        sem_mudanca: 0,
        erros: 0,
        detalhes,
      });
      return {
        hash,
        pulado: true,
        novos: 0,
        atualizados: 0,
        sem_mudanca: 0,
        erros: 0,
        desativados: 0,
        capas_buscadas: capas.buscadas,
        capas_encontradas: capas.encontradas,
        sem_capa_restantes: capas.sem_capa_restantes,
        metadata_buscada: metadata.buscadas,
        metadata_com_ano: metadata.com_ano,
        metadata_com_genero: metadata.com_genero,
        sem_metadata_restantes: metadata.sem_metadata_restantes,
        detalhes,
      };
    }
  }

  const linhas = atribuirSlugs(parsePlanilha(buffer));
  let novos = 0;
  const albunsNovos: { slug: string; banda: string; album: string }[] = [];
  const atualizados = 0;
  let sem_mudanca = 0;
  let erros = 0;
  const erroDetalhes: string[] = [];

  const { albuns: existentes, temIdentidade } =
    await carregarAlbunsExistentes(supabase);
  const slugsUsados = new Set(existentes.map((a) => a.slug));

  for (const linha of linhas) {
    try {
      const atual = encontrarAlbumExistente(linha, existentes);
      if (atual) {
        sem_mudanca += 1;
        if (temIdentidade && !atual.planilha_slug) {
          const { error } = await supabase
            .from("albuns")
            .update({
              planilha_slug: linha.slug,
              planilha_episodio: linha.episodio,
              planilha_banda: linha.banda,
              planilha_album: linha.album,
            })
            .eq("id", atual.id)
            .is("planilha_slug", null);
          if (!error) {
            atual.planilha_slug = linha.slug;
            atual.planilha_episodio = linha.episodio;
            atual.planilha_banda = linha.banda;
            atual.planilha_album = linha.album;
          }
        }
        continue;
      }

      const slug = slugDisponivel(linha.slug, slugsUsados, linha.episodio);
      const base = {
        slug,
        episodio: linha.episodio,
        banda: linha.banda,
        album: linha.album,
        nota_podcast: linha.nota,
        ativo: true,
      };
      let { error } = await supabase.from("albuns").insert(
        temIdentidade
          ? {
              ...base,
              planilha_slug: linha.slug,
              planilha_episodio: linha.episodio,
              planilha_banda: linha.banda,
              planilha_album: linha.album,
            }
          : base
      );
      if (error && colunaEdicaoAusente(error)) {
        ({ error } = await supabase.from("albuns").insert(base));
      }
      if (error) throw error;
      slugsUsados.add(slug);
      albunsNovos.push({
        slug,
        banda: linha.banda,
        album: linha.album,
      });
      existentes.push({
        id: slug,
        slug,
        episodio: linha.episodio,
        banda: linha.banda,
        album: linha.album,
        nota_podcast: linha.nota,
        ativo: true,
        planilha_slug: linha.slug,
        planilha_episodio: linha.episodio,
        planilha_banda: linha.banda,
        planilha_album: linha.album,
      });
      novos += 1;
    } catch (e) {
      erros += 1;
      erroDetalhes.push(
        `${linha.slug}: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  const desativados = 0;

  const capas = await processarCapasPendentes(supabase);
  const metadata = await processarMetadataPendentes(supabase, {
    lotes: lotesMetadata(false),
    ignorarRetry: Boolean(opts.forcar),
  });

  const detalhes = {
    desativados,
    capas,
    metadata,
    erros: erroDetalhes.slice(0, 50),
    total_linhas: linhas.length,
  };

  if (albunsNovos.length) {
    await notificarNovosAlbuns(albunsNovos);
  }

  await supabase.from("sync_log").insert({
    origem: opts.origem,
    hash_arquivo: hash,
    novos,
    atualizados,
    sem_mudanca,
    erros,
    detalhes,
  });

  return {
    hash,
    pulado: false,
    novos,
    atualizados,
    sem_mudanca,
    erros,
    desativados,
    capas_buscadas: capas.buscadas,
    capas_encontradas: capas.encontradas,
    sem_capa_restantes: capas.sem_capa_restantes,
    metadata_buscada: metadata.buscadas,
    metadata_com_ano: metadata.com_ano,
    metadata_com_genero: metadata.com_genero,
    sem_metadata_restantes: metadata.sem_metadata_restantes,
    detalhes,
  };
}
