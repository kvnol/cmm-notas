/**
 * Sanity check: Hit@10 da galera suavizada com e sem mín. 5 votos
 * (regras da seção "Bem avaliados"). Sem bootstrap — só ordem de grandeza.
 *
 * Uso: npx tsx scripts/hit10-sanity-min-votos.ts
 */
import { createClient } from "@supabase/supabase-js";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";

const PRIOR_M = 5;
const MIN_VOTOS = 5;

type User = { id: string; notas: Map<string, number> };

async function main() {
  const sb = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  const pads = await sb.from("padrinhos").select("id").eq("ativo", true);
  if (pads.error) throw pads.error;

  const votosAll: { padrinho_id: string; album_id: string; nota: number }[] =
    [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("votos")
      .select("padrinho_id, album_id, nota")
      .range(from, from + 999);
    if (error) throw error;
    if (!data?.length) break;
    for (const r of data) {
      votosAll.push({
        padrinho_id: r.padrinho_id,
        album_id: r.album_id,
        nota: Number(r.nota),
      });
    }
    if (data.length < 1000) break;
  }

  const albunsAll: {
    id: string;
    slug: string;
    ativo: boolean;
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("albuns")
      .select("id, slug, ativo")
      .range(from, from + 999);
    if (error) throw error;
    if (!data?.length) break;
    albunsAll.push(...(data as typeof albunsAll));
    if (data.length < 1000) break;
  }

  const albumPorId = new Map(
    albunsAll
      .filter((a) => a.ativo !== false)
      .map((a) => [a.id, a.slug] as const)
  );

  const matriz = new Map<string, Map<string, number>>();
  const notasPor = new Map<string, Map<string, number>>();
  for (const v of votosAll) {
    const slug = albumPorId.get(v.album_id);
    if (!slug) continue;
    let m = matriz.get(slug);
    if (!m) {
      m = new Map();
      matriz.set(slug, m);
    }
    m.set(v.padrinho_id, v.nota);
    let u = notasPor.get(v.padrinho_id);
    if (!u) {
      u = new Map();
      notasPor.set(v.padrinho_id, u);
    }
    u.set(slug, v.nota);
  }

  const users: User[] = (pads.data ?? [])
    .map((p) => ({
      id: p.id as string,
      notas: notasPor.get(p.id as string) ?? new Map(),
    }))
    .filter((u) => u.notas.size >= 8);

  let globalSum = 0;
  let globalN = 0;
  for (const u of users) {
    for (const n of u.notas.values()) {
      globalSum += n;
      globalN += 1;
    }
  }
  const globalMean = globalN ? globalSum / globalN : 7;

  function scoreGalera(
    slug: string,
    userId: string,
    minVotos: number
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
    if (v < minVotos) return null;
    return (v * (s / v) + PRIOR_M * globalMean) / (v + PRIOR_M);
  }

  function hitAt10(minVotos: number) {
    let n = 0;
    let hits = 0;
    const allSlugs = [...matriz.keys()];
    for (const u of users) {
      for (const [slugHide, real] of u.notas) {
        if (real < 8) continue;
        const cands: { slug: string; pred: number }[] = [];
        for (const slug of allSlugs) {
          if (slug !== slugHide && u.notas.has(slug)) continue;
          const pred = scoreGalera(slug, u.id, minVotos);
          if (pred == null) continue;
          cands.push({ slug, pred });
        }
        // se o álbum escondido não entra no pool (poucos votos), não conta
        if (!cands.some((c) => c.slug === slugHide)) continue;
        cands.sort((a, b) => b.pred - a.pred);
        const rank = cands.findIndex((c) => c.slug === slugHide);
        n += 1;
        if (rank >= 0 && rank < 10) hits += 1;
      }
    }
    return { n, hits, rate: n ? hits / n : 0 };
  }

  const semFiltro = hitAt10(1); // qualquer voto externo
  const comMin5 = hitAt10(MIN_VOTOS);

  const out = {
    criterio: "Hit@10 galera suavizada (m=5), real≥8, LOO sem vazamento",
    semFiltroMinVotos: { minVotos: 1, ...semFiltro },
    comFiltroSecao: { minVotos: MIN_VOTOS, ...comMin5 },
    deltaPp: (comMin5.rate - semFiltro.rate) * 100,
    leitura:
      comMin5.rate + 0.03 < semFiltro.rate
        ? "Hit@10 caiu >3pp com mín. 5 votos — revisar filtro/diversidade na UI."
        : comMin5.rate > semFiltro.rate + 0.03
          ? "Hit@10 subiu com o filtro (pool menor, álbuns mais conhecidos) — ok manter."
          : "Mesma ordem de grandeza — filtro de 5 votos ok.",
  };

  console.log(JSON.stringify(out, null, 2));
  const dir = join(process.cwd(), "scripts/results");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "hit10-sanity-min-votos.json"),
    JSON.stringify(out, null, 2) + "\n"
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
