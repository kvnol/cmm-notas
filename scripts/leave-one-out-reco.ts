/**
 * Leave-one-out das recomendações (camada 2 vs baselines).
 *
 * Uso: npx tsx scripts/leave-one-out-reco.ts
 * Saída: stdout JSON + scripts/results/leave-one-out-reco.json
 *
 * Critério de decisão (fixado ANTES de rodar — não alterar após ver resultados):
 * camada 2 entra se (i) MAE ≥5% abaixo do melhor baseline com IC
 * bootstrap-por-usuário da diferença excluindo 0, (ii) Hit@10 melhor,
 * (iii) cobertura > 70%. Senão: só camada 1.
 *
 * Experimento extra (mesmo critério de MAE/IC, um só):
 * `user_genero_bias_podcast` = média do usuário por gênero + viés do álbum + podcast.
 * Entra na camada 1 se MAE macro ≥5% abaixo do melhor baseline atual com IC
 * bootstrap-por-usuário excluindo 0 no sentido certo.
 *
 * Gatilho de reavaliação (não rodar “até dar certo”):
 * reavaliar com o MESMO critério quando votos totais dobrarem (~3900)
 * OU houver ≥15 usuários na faixa 16–40 notas.
 *
 * Armadilhas evitadas:
 * - compat recalculada sem a nota escondida
 * - baselines fortes (galera, média u, u+viés álbum, podcast, u+viés+podcast, w=1)
 * - Hit@10 / Spearman / cobertura + híbrido + IC por usuário
 * - NÃO ajustar pesos do algoritmo de compatibilidade com base neste LOO
 */
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import {
  calcularCompatibilidade,
  chaveVotoBatalha,
  type PerfilComparavel,
} from "../lib/compatibilidade";
import type { AlbumCatalogoRef } from "../lib/padrinhos-perfil-shared";

const MIN_VIZINHOS_ALBUM = 2;
const PRIOR_M = 5;
const CRITERIO_MAE_MELHORIA = 0.05;
const CRITERIO_COBERTURA = 0.7;
const BOOTSTRAP_N = 2000;
const RESULT_PATH = join(
  process.cwd(),
  "scripts/results/leave-one-out-reco.json"
);

/** Reavaliar só quando um destes for verdadeiro (fixado com a decisão). */
const REAVALIACAO = {
  votosTotaisAlvo: 3900,
  usuariosFaixa16a40Min: 15,
} as const;

type Nota = { slug: string; banda: string; album: string; nota: number };
type User = {
  id: string;
  nome: string;
  perfilBase: PerfilComparavel;
  notas: Map<string, number>;
  media: number;
};

type PredMap = Record<string, number | null>;

function limpar(arr: unknown): string[] {
  return Array.isArray(arr)
    ? arr.map(String).map((s) => s.trim()).filter(Boolean)
    : [];
}

function spearman(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const rank = (vals: number[]) => {
    const idx = vals.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const r = new Array<number>(n);
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && idx[j + 1]!.v === idx[i]!.v) j++;
      const avg = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[idx[k]!.i] = avg;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(xs);
  const ry = rank(ys);
  let srx = 0;
  let sry = 0;
  let srx2 = 0;
  let sry2 = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    srx += rx[i]!;
    sry += ry[i]!;
    srx2 += rx[i]! * rx[i]!;
    sry2 += ry[i]! * ry[i]!;
    sxy += rx[i]! * ry[i]!;
  }
  const num = n * sxy - srx * sry;
  const den = Math.sqrt((n * srx2 - srx * srx) * (n * sry2 - sry * sry));
  if (den < 1e-12) return null;
  return num / den;
}

function mae(pairs: { real: number; pred: number }[]): number | null {
  if (!pairs.length) return null;
  return (
    pairs.reduce((s, p) => s + Math.abs(p.real - p.pred), 0) / pairs.length
  );
}

async function loadAll() {
  const sb = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  const padsRes = await sb
    .from("padrinhos")
    .select("id, nome, top_bandas, top_albuns, top_musicas")
    .eq("ativo", true);
  if (padsRes.error) throw padsRes.error;

  const votosAll: { padrinho_id: string; album_id: string; nota: number }[] =
    [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("votos")
      .select("padrinho_id, album_id, nota")
      .range(from, from + 999);
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      votosAll.push({
        padrinho_id: row.padrinho_id,
        album_id: row.album_id,
        nota: Number(row.nota),
      });
    }
    if (data.length < 1000) break;
  }

  const albunsAll: {
    id: string;
    slug: string;
    banda: string;
    album: string;
    generos: unknown;
    ativo: boolean;
    nota_podcast: number | null;
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("albuns")
      .select("id, slug, banda, album, generos, ativo, nota_podcast")
      .range(from, from + 999);
    if (error) throw error;
    if (!data?.length) break;
    albunsAll.push(
      ...(data as {
        id: string;
        slug: string;
        banda: string;
        album: string;
        generos: unknown;
        ativo: boolean;
        nota_podcast: number | null;
      }[])
    );
    if (data.length < 1000) break;
  }

  const batRes = await sb
    .from("batalha_votos")
    .select("padrinho_id, confronto_id, item_id");
  const bat = batRes.error ? [] : batRes.data ?? [];

  const albumPorId = new Map(
    albunsAll
      .filter((a) => a.ativo !== false)
      .map((a) => [
        a.id,
        {
          slug: a.slug,
          banda: a.banda,
          album: a.album,
          generos: Array.isArray(a.generos)
            ? a.generos.map(String).map((s) => s.trim()).filter(Boolean)
            : [],
          nota_podcast:
            a.nota_podcast == null ? null : Number(a.nota_podcast),
        },
      ])
  );

  const catalogo: AlbumCatalogoRef[] = albunsAll
    .filter((a) => a.ativo !== false)
    .map((a) => ({
      slug: a.slug,
      banda: a.banda,
      album: a.album,
      generos: Array.isArray(a.generos) ? a.generos.map(String) : [],
    }));

  const batPor = new Map<string, string[]>();
  for (const r of bat) {
    const lista = batPor.get(r.padrinho_id) ?? [];
    lista.push(chaveVotoBatalha(String(r.confronto_id), String(r.item_id)));
    batPor.set(r.padrinho_id, lista);
  }

  const notasPor = new Map<string, Nota[]>();
  for (const v of votosAll) {
    const al = albumPorId.get(v.album_id);
    if (!al?.slug) continue;
    const lista = notasPor.get(v.padrinho_id) ?? [];
    lista.push({
      slug: al.slug,
      banda: al.banda,
      album: al.album,
      nota: v.nota,
    });
    notasPor.set(v.padrinho_id, lista);
  }

  const podcastPorSlug = new Map<string, number>();
  const generosPorSlug = new Map<string, string[]>();
  for (const a of albumPorId.values()) {
    if (a.nota_podcast != null) podcastPorSlug.set(a.slug, a.nota_podcast);
    generosPorSlug.set(a.slug, a.generos);
  }

  // matriz: slug -> userId -> nota
  const matriz = new Map<string, Map<string, number>>();
  for (const [uid, lista] of notasPor) {
    for (const n of lista) {
      let m = matriz.get(n.slug);
      if (!m) {
        m = new Map();
        matriz.set(n.slug, m);
      }
      m.set(uid, n.nota);
    }
  }

  const users: User[] = (padsRes.data ?? [])
    .map((p) => {
      const notasList = notasPor.get(p.id) ?? [];
      const notas = new Map(notasList.map((n) => [n.slug, n.nota]));
      const media =
        notasList.length === 0
          ? 0
          : notasList.reduce((s, n) => s + n.nota, 0) / notasList.length;
      return {
        id: p.id,
        nome: String(p.nome),
        media,
        notas,
        perfilBase: {
          top_bandas: limpar(p.top_bandas),
          top_albuns: limpar(p.top_albuns),
          top_musicas: limpar(p.top_musicas),
          albuns: notasList,
          votos_batalha: batPor.get(p.id) ?? [],
        },
      };
    })
    .filter((u) => u.notas.size >= 8);

  return {
    users,
    catalogo,
    matriz,
    podcastPorSlug,
    generosPorSlug,
    allSlugs: [...matriz.keys()],
  };
}

function perfilSemNota(u: User, slugHide: string): PerfilComparavel {
  return {
    ...u.perfilBase,
    albuns: u.perfilBase.albuns.filter((a) => a.slug !== slugHide),
  };
}

function mediaSem(u: User, slugHide: string): number {
  let s = 0;
  let n = 0;
  for (const [slug, nota] of u.notas) {
    if (slug === slugHide) continue;
    s += nota;
    n += 1;
  }
  return n ? s / n : 0;
}

type Vizinho = { user: User; score: number }; // score = percentual/100

function vizinhosDe(
  u: User,
  slugHide: string,
  others: User[],
  catalogo: AlbumCatalogoRef[]
): Vizinho[] {
  const eu = perfilSemNota(u, slugHide);
  const out: Vizinho[] = [];
  for (const v of others) {
    if (v.id === u.id) continue;
    const c = calcularCompatibilidade(eu, v.perfilBase, catalogo);
    if (!c?.evidencia_suficiente) continue;
    out.push({ user: v, score: c.percentual / 100 });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

function peso(score: number, modo: "1" | "score" | "score2"): number {
  if (modo === "1") return 1;
  if (modo === "score") return Math.max(0, score);
  return Math.max(0, score) ** 2;
}

function predCamada2(
  slug: string,
  mediaU: number,
  vizinhos: Vizinho[],
  K: number,
  modoW: "1" | "score" | "score2",
  centrar: boolean,
  slugHide: string,
  userId: string
): { pred: number | null; nViz: number } {
  const top = vizinhos.slice(0, K);
  let sw = 0;
  let soma = 0;
  let nViz = 0;
  for (const { user: v, score } of top) {
    if (v.id === userId) continue;
    const nota = v.notas.get(slug);
    if (nota == null) continue;
    // vizinho também "não usa" a nota escondida do usuário — já não tem
    const w = peso(score, modoW);
    if (w <= 0) continue;
    nViz += 1;
    const contrib = centrar ? nota - v.media : nota;
    // se centrar, usamos média completa do vizinho (a nota escondida é do user, não dele)
    soma += w * contrib;
    sw += w;
  }
  if (nViz < MIN_VIZINHOS_ALBUM || sw <= 0) return { pred: null, nViz };
  const raw = centrar ? mediaU + soma / sw : soma / sw;
  return { pred: Math.min(10, Math.max(0, raw)), nViz };
}

function predGalera(
  slug: string,
  matriz: Map<string, Map<string, number>>,
  userId: string,
  prior: number
): number | null {
  const m = matriz.get(slug);
  if (!m) return null;
  let s = 0;
  let v = 0;
  for (const [uid, nota] of m) {
    if (uid === userId) continue;
    s += nota;
    v += 1;
  }
  if (!v) return null;
  return (v * (s / v) + PRIOR_M * prior) / (v + PRIOR_M);
}

function predViesAlbum(
  slug: string,
  mediaU: number,
  matriz: Map<string, Map<string, number>>,
  userId: string,
  globalMean: number
): number | null {
  const m = matriz.get(slug);
  if (!m) return null;
  let s = 0;
  let v = 0;
  for (const [uid, nota] of m) {
    if (uid === userId) continue;
    s += nota;
    v += 1;
  }
  if (!v) return null;
  const albumMean = s / v;
  return Math.min(10, Math.max(0, mediaU + (albumMean - globalMean)));
}

/** Média do usuário por gênero, sem a nota escondida. Multi-label = média das médias. */
function mediaUserPorGenero(
  u: User,
  slugHide: string,
  slugAlvo: string,
  generosPorSlug: Map<string, string[]>,
  fallback: number
): number {
  const acc = new Map<string, { s: number; n: number }>();
  for (const [slug, nota] of u.notas) {
    if (slug === slugHide) continue;
    const gens = generosPorSlug.get(slug) ?? [];
    for (const g of gens) {
      const cur = acc.get(g) ?? { s: 0, n: 0 };
      cur.s += nota;
      cur.n += 1;
      acc.set(g, cur);
    }
  }
  const alvo = generosPorSlug.get(slugAlvo) ?? [];
  const medias: number[] = [];
  for (const g of alvo) {
    const cur = acc.get(g);
    if (cur && cur.n > 0) medias.push(cur.s / cur.n);
  }
  if (!medias.length) return fallback;
  return medias.reduce((s, x) => s + x, 0) / medias.length;
}

/** Média por gênero + viés do álbum (+ opcionalmente podcast). */
function predGeneroBias(
  slug: string,
  u: User,
  slugHide: string,
  matriz: Map<string, Map<string, number>>,
  generosPorSlug: Map<string, string[]>,
  globalMean: number,
  podcastPorSlug: Map<string, number>,
  comPodcast: boolean
): number | null {
  const mediaU = mediaSem(u, slugHide);
  const mediaG = mediaUserPorGenero(
    u,
    slugHide,
    slug,
    generosPorSlug,
    mediaU
  );
  const vies = predViesAlbum(slug, mediaG, matriz, u.id, globalMean);
  if (!comPodcast) return vies;
  const podcast = podcastPorSlug.get(slug) ?? null;
  if (vies == null && podcast == null) return null;
  if (vies != null && podcast != null) return (vies + podcast) / 2;
  return vies ?? podcast;
}

type Row = {
  userId: string;
  slug: string;
  real: number;
  faixa: string;
  cobertura: boolean;
  preds: PredMap;
  hitCandidates: { method: string; rank: number | null; inTop10: boolean }[];
};

function faixaNotas(n: number): string {
  if (n <= 15) return "8-15";
  if (n <= 40) return "16-40";
  return "40+";
}

async function main() {
  console.error("Carregando dados…");
  const {
    users,
    catalogo,
    matriz,
    podcastPorSlug,
    generosPorSlug,
    allSlugs,
  } = await loadAll();
  console.error(`Usuários ≥8 notas: ${users.length}`);

  let globalSum = 0;
  let globalN = 0;
  for (const u of users) {
    for (const nota of u.notas.values()) {
      globalSum += nota;
      globalN += 1;
    }
  }
  const globalMean = globalN ? globalSum / globalN : 7;

  const configs: { key: string; K: number; w: "1" | "score" | "score2"; c: boolean }[] =
    [];
  for (const K of [5, 10, 20] as const) {
    for (const w of ["1", "score", "score2"] as const) {
      for (const c of [true, false] as const) {
        configs.push({ key: `c2_K${K}_w${w}_cen${c ? 1 : 0}`, K, w, c });
      }
    }
  }

  // config principal proposta
  const PRIMARY = "c2_K10_wscore2_cen1";

  const rows: Row[] = [];
  let done = 0;
  const totalVotes = users.reduce((s, u) => s + u.notas.size, 0);

  for (const u of users) {
    for (const [slugHide, real] of u.notas) {
      done += 1;
      if (done % 200 === 0) {
        console.error(`… ${done}/${totalVotes}`);
      }

      const mediaU = mediaSem(u, slugHide);
      const viz = vizinhosDe(u, slugHide, users, catalogo);

      const galera = predGalera(slugHide, matriz, u.id, globalMean);
      const mediaUser = mediaU;
      const vies = predViesAlbum(
        slugHide,
        mediaU,
        matriz,
        u.id,
        globalMean
      );
      const podcast = podcastPorSlug.get(slugHide) ?? null;
      const viesPod =
        vies != null && podcast != null ? (vies + podcast) / 2 : vies ?? podcast;
      const generoBias = predGeneroBias(
        slugHide,
        u,
        slugHide,
        matriz,
        generosPorSlug,
        globalMean,
        podcastPorSlug,
        false
      );
      const generoBiasPod = predGeneroBias(
        slugHide,
        u,
        slugHide,
        matriz,
        generosPorSlug,
        globalMean,
        podcastPorSlug,
        true
      );

      const preds: PredMap = {
        galera,
        media_user: mediaUser,
        user_bias_album: vies,
        podcast,
        user_bias_podcast: viesPod,
        user_genero_bias: generoBias,
        user_genero_bias_podcast: generoBiasPod,
      };

      let cobertura = false;
      for (const cfg of configs) {
        const { pred, nViz } = predCamada2(
          slugHide,
          mediaU,
          viz,
          cfg.K,
          cfg.w,
          cfg.c,
          slugHide,
          u.id
        );
        preds[cfg.key] = pred;
        if (cfg.key === PRIMARY && nViz >= MIN_VIZINHOS_ALBUM) cobertura = true;
      }

      // híbrido: primary se cobrir, senão melhor camada1 (vies+podcast ou galera)
      const p2 = preds[PRIMARY];
      const fallback =
        viesPod ?? vies ?? galera ?? mediaUser;
      preds.hibrido = p2 != null ? p2 : fallback;

      // Hit@10: só se real ≥ 8 — rank do álbum escondido na lista de candidatos
      const hitCandidates: Row["hitCandidates"] = [];
      if (real >= 8) {
        const methods = [
          PRIMARY,
          "c2_K10_w1_cen1",
          "galera",
          "user_bias_album",
          "user_bias_podcast",
          "user_genero_bias_podcast",
          "hibrido",
        ];
        for (const method of methods) {
          type Cand = { slug: string; pred: number };
          const cands: Cand[] = [];
          for (const slug of allSlugs) {
            if (slug !== slugHide && u.notas.has(slug)) continue; // já notou (exceto hide)
            // hide: tratado como não notado
            let pred: number | null = null;
            if (method.startsWith("c2_")) {
              const cfg = configs.find((c) => c.key === method)!;
              pred = predCamada2(
                slug,
                mediaU,
                viz,
                cfg.K,
                cfg.w,
                cfg.c,
                slugHide,
                u.id
              ).pred;
            } else if (method === "galera") {
              pred = predGalera(slug, matriz, u.id, globalMean);
            } else if (method === "user_bias_album") {
              pred = predViesAlbum(slug, mediaU, matriz, u.id, globalMean);
            } else if (method === "user_bias_podcast") {
              const v = predViesAlbum(slug, mediaU, matriz, u.id, globalMean);
              const p = podcastPorSlug.get(slug) ?? null;
              pred = v != null && p != null ? (v + p) / 2 : v ?? p;
            } else if (method === "user_genero_bias_podcast") {
              pred = predGeneroBias(
                slug,
                u,
                slugHide,
                matriz,
                generosPorSlug,
                globalMean,
                podcastPorSlug,
                true
              );
            } else if (method === "hibrido") {
              const cfg = configs.find((c) => c.key === PRIMARY)!;
              const p2h = predCamada2(
                slug,
                mediaU,
                viz,
                cfg.K,
                cfg.w,
                cfg.c,
                slugHide,
                u.id
              ).pred;
              if (p2h != null) pred = p2h;
              else {
                const v = predViesAlbum(slug, mediaU, matriz, u.id, globalMean);
                const p = podcastPorSlug.get(slug) ?? null;
                pred = v != null && p != null ? (v + p) / 2 : v ?? p ?? predGalera(slug, matriz, u.id, globalMean);
              }
            }
            if (pred == null) continue;
            cands.push({ slug, pred });
          }
          cands.sort((a, b) => b.pred - a.pred);
          const rank = cands.findIndex((c) => c.slug === slugHide);
          hitCandidates.push({
            method,
            rank: rank >= 0 ? rank + 1 : null,
            inTop10: rank >= 0 && rank < 10,
          });
        }
      }

      rows.push({
        userId: u.id,
        slug: slugHide,
        real,
        faixa: faixaNotas(u.notas.size),
        cobertura,
        preds,
        hitCandidates,
      });
    }
  }

  // —— agregação ——
  const methods = [
    PRIMARY,
    "c2_K5_wscore2_cen1",
    "c2_K20_wscore2_cen1",
    "c2_K10_w1_cen1",
    "c2_K10_wscore_cen1",
    "c2_K10_wscore2_cen0",
    "galera",
    "media_user",
    "user_bias_album",
    "podcast",
    "user_bias_podcast",
    "user_genero_bias",
    "user_genero_bias_podcast",
    "hibrido",
  ];

  function pairsFor(method: string, filter?: (r: Row) => boolean) {
    return rows
      .filter((r) => (filter ? filter(r) : true))
      .map((r) => {
        const pred = r.preds[method];
        if (pred == null) return null;
        return { userId: r.userId, real: r.real, pred };
      })
      .filter((x): x is { userId: string; real: number; pred: number } => x != null);
  }

  function maePorUsuario(method: string) {
    const byU = new Map<string, { real: number; pred: number }[]>();
    for (const p of pairsFor(method)) {
      const list = byU.get(p.userId) ?? [];
      list.push(p);
      byU.set(p.userId, list);
    }
    const perUser: { userId: string; mae: number; n: number }[] = [];
    for (const [userId, list] of byU) {
      const m = mae(list);
      if (m == null) continue;
      perUser.push({ userId, mae: m, n: list.length });
    }
    return perUser;
  }

  function bootstrapDiff(
    methodA: string,
    methodB: string
  ): { mean: number; lo: number; hi: number; excludesZero: boolean } {
    const users = [...new Set(rows.map((r) => r.userId))];
    const perUserDiff: number[] = [];
    for (const uid of users) {
      const a = pairsFor(methodA, (r) => r.userId === uid);
      const b = pairsFor(methodB, (r) => r.userId === uid);
      // only shared votes where both predict
      const mapB = new Map(b.map((p) => [`${p.real}|${p.pred}`, p])); // weak
      const bySlug = new Map<string, { real: number; predA?: number; predB?: number }>();
      for (const p of a) {
        // need slug - rebuild from rows
      }
    }
    // rebuild properly from rows
    const userDiffs: number[] = [];
    for (const uid of users) {
      const rs = rows.filter((r) => r.userId === uid);
      const errsA: number[] = [];
      const errsB: number[] = [];
      for (const r of rs) {
        const pa = r.preds[methodA];
        const pb = r.preds[methodB];
        if (pa == null || pb == null) continue;
        errsA.push(Math.abs(r.real - pa));
        errsB.push(Math.abs(r.real - pb));
      }
      if (!errsA.length) continue;
      const maeA = errsA.reduce((s, x) => s + x, 0) / errsA.length;
      const maeB = errsB.reduce((s, x) => s + x, 0) / errsB.length;
      userDiffs.push(maeB - maeA); // positive => A better (lower MAE)
    }
    if (!userDiffs.length) {
      return { mean: 0, lo: 0, hi: 0, excludesZero: false };
    }
    const means: number[] = [];
    for (let b = 0; b < BOOTSTRAP_N; b++) {
      let s = 0;
      for (let i = 0; i < userDiffs.length; i++) {
        s += userDiffs[Math.floor(Math.random() * userDiffs.length)]!;
      }
      means.push(s / userDiffs.length);
    }
    means.sort((a, b) => a - b);
    const lo = means[Math.floor(0.025 * means.length)]!;
    const hi = means[Math.floor(0.975 * means.length)]!;
    const mean = userDiffs.reduce((s, x) => s + x, 0) / userDiffs.length;
    return { mean, lo, hi, excludesZero: lo > 0 || hi < 0 };
  }

  const nFaixa16a40 = new Set(
    rows.filter((r) => r.faixa === "16-40").map((r) => r.userId)
  ).size;

  const summary: Record<string, unknown> = {
    criterio: {
      maeMelhoriaMin: CRITERIO_MAE_MELHORIA,
      coberturaMin: CRITERIO_COBERTURA,
      primary: PRIMARY,
    },
    reavaliacao: {
      ...REAVALIACAO,
      votosTotaisAtual: rows.length,
      usuariosFaixa16a40Atual: nFaixa16a40,
      disparar:
        rows.length >= REAVALIACAO.votosTotaisAlvo ||
        nFaixa16a40 >= REAVALIACAO.usuariosFaixa16a40Min,
    },
    nUsers: users.length,
    nVotesLOO: rows.length,
    coberturaPrimary:
      rows.filter((r) => r.cobertura).length / Math.max(1, rows.length),
  };

  const maeTable: Record<string, unknown> = {};
  for (const m of methods) {
    const pairs = pairsFor(m);
    const perUser = maePorUsuario(m);
    const maeGlobal = mae(pairs);
    const maeUserMacro =
      perUser.length === 0
        ? null
        : perUser.reduce((s, p) => s + p.mae, 0) / perUser.length;
    maeTable[m] = {
      n: pairs.length,
      mae_micro: maeGlobal,
      mae_macro_user: maeUserMacro,
    };
  }
  summary.mae = maeTable;

  // best baseline camada 1 (sem gênero — gênero é experimento separado)
  const baselines = [
    "galera",
    "media_user",
    "user_bias_album",
    "podcast",
    "user_bias_podcast",
  ];
  let bestBaseline = baselines[0]!;
  let bestMae = Infinity;
  for (const b of baselines) {
    const m = (maeTable[b] as { mae_macro_user: number | null }).mae_macro_user;
    if (m != null && m < bestMae) {
      bestMae = m;
      bestBaseline = b;
    }
  }

  const primaryMae = (maeTable[PRIMARY] as { mae_macro_user: number | null })
    .mae_macro_user;
  const melhoria =
    primaryMae != null && bestMae < Infinity
      ? (bestMae - primaryMae) / bestMae
      : null;
  const boot = bootstrapDiff(PRIMARY, bestBaseline);

  // Experimento gênero vs melhor baseline atual (critério MAE 5% + IC, fixado antes)
  const GENERO = "user_genero_bias_podcast";
  const generoMae = (maeTable[GENERO] as { mae_macro_user: number | null })
    .mae_macro_user;
  const melhoriaGenero =
    generoMae != null && bestMae < Infinity
      ? (bestMae - generoMae) / bestMae
      : null;
  const bootGenero = bootstrapDiff(GENERO, bestBaseline);

  // Hit@10
  const hit: Record<string, { n: number; hits: number; rate: number }> = {};
  for (const r of rows) {
    for (const h of r.hitCandidates) {
      const slot = hit[h.method] ?? { n: 0, hits: 0, rate: 0 };
      slot.n += 1;
      if (h.inTop10) slot.hits += 1;
      hit[h.method] = slot;
    }
  }
  for (const k of Object.keys(hit)) {
    hit[k]!.rate = hit[k]!.n ? hit[k]!.hits / hit[k]!.n : 0;
  }
  summary.hitAt10 = hit;

  // Spearman por usuário (primary + baselines)
  function spearmanMacro(method: string) {
    const byU = new Map<string, { real: number; pred: number }[]>();
    for (const p of pairsFor(method)) {
      const list = byU.get(p.userId) ?? [];
      list.push(p);
      byU.set(p.userId, list);
    }
    const rhos: number[] = [];
    for (const list of byU.values()) {
      const rho = spearman(
        list.map((x) => x.real),
        list.map((x) => x.pred)
      );
      if (rho != null) rhos.push(rho);
    }
    return {
      nUsers: rhos.length,
      mean: rhos.length
        ? rhos.reduce((s, x) => s + x, 0) / rhos.length
        : null,
    };
  }
  summary.spearman = {
    [PRIMARY]: spearmanMacro(PRIMARY),
    [bestBaseline]: spearmanMacro(bestBaseline),
    [GENERO]: spearmanMacro(GENERO),
    hibrido: spearmanMacro("hibrido"),
    galera: spearmanMacro("galera"),
  };

  // por faixa
  const porFaixa: Record<string, unknown> = {};
  for (const f of ["8-15", "16-40", "40+"]) {
    const sub = rows.filter((r) => r.faixa === f);
    const maeP = mae(
      sub
        .map((r) => {
          const p = r.preds[PRIMARY];
          return p == null ? null : { real: r.real, pred: p };
        })
        .filter((x): x is { real: number; pred: number } => x != null)
    );
    const maeB = mae(
      sub
        .map((r) => {
          const p = r.preds[bestBaseline];
          return p == null ? null : { real: r.real, pred: p };
        })
        .filter((x): x is { real: number; pred: number } => x != null)
    );
    porFaixa[f] = {
      n: sub.length,
      cobertura: sub.filter((r) => r.cobertura).length / Math.max(1, sub.length),
      mae_primary: maeP,
      mae_best_baseline: maeB,
    };
  }
  summary.porFaixa = porFaixa;

  const cobertura = summary.coberturaPrimary as number;
  const hitPrimary = hit[PRIMARY]?.rate ?? 0;
  const hitBase = hit[bestBaseline]?.rate ?? 0;

  const passaMae =
    melhoria != null &&
    melhoria >= CRITERIO_MAE_MELHORIA &&
    boot.lo > 0;
  const passaHit = hitPrimary > hitBase;
  const passaCob = cobertura > CRITERIO_COBERTURA;

  const passaMaeGenero =
    melhoriaGenero != null &&
    melhoriaGenero >= CRITERIO_MAE_MELHORIA &&
    bootGenero.lo > 0;

  summary.decisao = {
    bestBaseline,
    melhoriaRelativaMae: melhoria,
    bootstrapDiff_baseline_minus_primary: boot,
    hitPrimary,
    hitBestBaseline: hitBase,
    cobertura,
    passaMae,
    passaHit,
    passaCobertura: passaCob,
    camada2Entra: passaMae && passaHit && passaCob,
    leitura: passaMae && passaHit && passaCob
      ? "Camada 2 entra (vizinhos ponderados)."
      : "Camada 2 NÃO entra pelo critério fixado — lançar só camada 1 / híbrido fallback.",
  };

  summary.experimentoGenero = {
    method: GENERO,
    vsBaseline: bestBaseline,
    melhoriaRelativaMae: melhoriaGenero,
    bootstrapDiff_baseline_minus_genero: bootGenero,
    hitGenero: hit[GENERO]?.rate ?? null,
    hitBestBaseline: hitBase,
    passaMae: passaMaeGenero,
    entraNaCamada1: passaMaeGenero,
    leitura: passaMaeGenero
      ? "Gênero entra na camada 1 (média por gênero + viés + podcast)."
      : "Gênero NÃO entra — manter user+viés+podcast sem média por gênero.",
  };

  const json = JSON.stringify(summary, null, 2);
  mkdirSync(dirname(RESULT_PATH), { recursive: true });
  writeFileSync(RESULT_PATH, json + "\n");
  console.error(`Salvo em ${RESULT_PATH}`);
  console.log(json);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
