import { createHash } from "crypto";
import fs from "fs/promises";
import path from "path";
import { buscarCapa } from "./capas";
import { buscarMetadadosDeezer } from "./enrichment";
import { parsePlanilha } from "./planilha";
import { gerarSlug, slugComEpisodio } from "./slug";
import { getSupabase } from "./supabase";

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

  // Só álbuns SEM capa (nunca rebaixa quem já tem capa_url)
  const { data: pendentes, error } = await supabase
    .from("albuns")
    .select("id, banda, album, capa_tentada_em")
    .eq("ativo", true)
    .is("capa_url", null)
    .or(
      `capa_tentada_em.is.null,capa_tentada_em.lt.${limite.toISOString()}`
    )
    .order("episodio", { ascending: false, nullsFirst: false })
    .limit(MAX_CAPAS_POR_EXEC);

  if (error) throw error;

  let buscadas = 0;
  let encontradas = 0;

  for (const album of pendentes ?? []) {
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

  // Incompleto: sem ano, sem gêneros ou sem ID Deezer (embed)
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

  for (let lote = 0; lote < maxLotes; lote += 1) {
    // Falta ano/gênero + (nunca tentou OU passou a janela de retry)
    let query = supabase
      .from("albuns")
      .select("id, banda, album, ano, genero, generos, deezer_album_id")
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

    const { data, error } = await query;
    if (error) throw error;

    const pendentes = (data ?? []).filter((a) => !processados.has(a.id));
    if (!pendentes.length) break;

    lotesFeitos += 1;

    for (const album of pendentes.slice(0, MAX_METADATA_POR_LOTE)) {
      processados.add(album.id);
      buscadas += 1;
      const meta = await buscarMetadadosDeezer(album.banda, album.album);
      const anoFinal = meta.ano ?? album.ano;
      const generosExistentes = Array.isArray(album.generos)
        ? (album.generos as string[])
        : album.genero
          ? [album.genero]
          : [];
      const generosFinal =
        meta.generos.length > 0 ? meta.generos : generosExistentes;
      const generoFinal = generosFinal[0] ?? album.genero ?? null;
      const { error: upErr } = await supabase
        .from("albuns")
        .update({
          ano: anoFinal,
          genero: generoFinal,
          generos: generosFinal,
          deezer_album_id: meta.deezer_album_id ?? album.deezer_album_id,
          metadata_tentada_em: new Date().toISOString(),
        })
        .eq("id", album.id);

      if (upErr) {
        console.error("Falha ao salvar metadados", album.id, upErr);
        continue;
      }

      if (anoFinal != null) com_ano += 1;
      if (generosFinal.length) com_genero += 1;
      if (album.ano == null && meta.ano != null) novos_ano += 1;
      if (generosExistentes.length === 0 && generosFinal.length > 0) {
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
  let atualizados = 0;
  let sem_mudanca = 0;
  let erros = 0;
  const erroDetalhes: string[] = [];
  const slugsAtivos = new Set<string>();

  // Busca existentes
  const { data: existentes, error: errExist } = await supabase
    .from("albuns")
    .select("id, slug, episodio, banda, album, nota_podcast, ativo");

  if (errExist) throw errExist;

  const porSlug = new Map((existentes ?? []).map((a) => [a.slug, a]));

  for (const linha of linhas) {
    slugsAtivos.add(linha.slug);
    const atual = porSlug.get(linha.slug);

    try {
      if (!atual) {
        const { error } = await supabase.from("albuns").insert({
          slug: linha.slug,
          episodio: linha.episodio,
          banda: linha.banda,
          album: linha.album,
          nota_podcast: linha.nota,
          ativo: true,
        });
        if (error) throw error;
        novos += 1;
      } else {
        const mudou =
          Number(atual.nota_podcast) !== linha.nota ||
          atual.episodio !== linha.episodio ||
          atual.banda !== linha.banda ||
          atual.album !== linha.album ||
          atual.ativo !== true;

        if (mudou) {
          const { error } = await supabase
            .from("albuns")
            .update({
              episodio: linha.episodio,
              banda: linha.banda,
              album: linha.album,
              nota_podcast: linha.nota,
              ativo: true,
            })
            .eq("id", atual.id);
          if (error) throw error;
          atualizados += 1;
        } else {
          sem_mudanca += 1;
        }
      }
    } catch (e) {
      erros += 1;
      erroDetalhes.push(
        `${linha.slug}: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  // Desativa álbuns que sumiram da planilha (não apaga votos)
  let desativados = 0;
  for (const a of existentes ?? []) {
    if (a.ativo && !slugsAtivos.has(a.slug)) {
      await supabase.from("albuns").update({ ativo: false }).eq("id", a.id);
      desativados += 1;
    }
  }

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
