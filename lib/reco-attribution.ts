/**
 * Atribuição client-side reco_exibida / reco_random → reco_avaliada_14d.
 *
 * Guarda em **localStorage** (não no GA4 — eventos não têm ID do padrinho).
 * Limitações (CHANGELOG): troca de aparelho perde o histórico; Safari fora do
 * PWA pode limpar storage ~7d sem uso → atribuição **subconta** (piso em 13/01).
 */

const KEY = "cmm_reco_exibida_v2";
const KEY_GA_SESSAO = "cmm_reco_ga_sessao_v1";
const DIAS = 14;

export type RecoExibicao = {
  posicao: number;
  origem: "galera" | "random";
  tem_nota_podcast: boolean;
  via_clique?: boolean;
  at: number; // epoch ms
};

type Store = Record<string, RecoExibicao>;

function lerStore(key: string): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function gravarStore(key: string, store: Store) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(store));
  } catch {
    /* quota / private mode */
  }
}

function limparExpirados(store: Store): Store {
  const agora = Date.now();
  const out: Store = {};
  for (const [slug, meta] of Object.entries(store)) {
    const dias = (agora - meta.at) / (1000 * 60 * 60 * 24);
    if (dias <= DIAS) out[slug] = meta;
  }
  return out;
}

function lerGaSessao(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(KEY_GA_SESSAO);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function marcarGaSessao(slug: string) {
  if (typeof window === "undefined") return;
  const set = lerGaSessao();
  set.add(slug);
  try {
    sessionStorage.setItem(KEY_GA_SESSAO, JSON.stringify([...set]));
  } catch {
    /* */
  }
}

/**
 * Registra exibição para atribuição 14d.
 * @returns se deve disparar `reco_exibida` no GA (1× por álbum por sessão de aba).
 */
export function registrarRecoExibida(
  slug: string,
  meta: Omit<RecoExibicao, "at" | "via_clique">
): { novaAtribuicao: boolean; dispararGaExibida: boolean } {
  let store = limparExpirados(lerStore(KEY));
  const jaTinha = Boolean(store[slug]);
  if (!jaTinha) {
    store[slug] = { ...meta, at: Date.now() };
    gravarStore(KEY, store);
  } else {
    // Mantém `at` original; atualiza origem se random (mais específico)
    if (meta.origem === "random" && store[slug]!.origem !== "random") {
      store[slug] = { ...store[slug]!, origem: "random", posicao: meta.posicao };
      gravarStore(KEY, store);
    }
  }

  const gaSessao = lerGaSessao();
  const dispararGaExibida = !gaSessao.has(slug);
  if (dispararGaExibida) marcarGaSessao(slug);

  return { novaAtribuicao: !jaTinha, dispararGaExibida };
}

/** Alias: Random conta como exibição para atribuição (e GA reco_exibida). */
export function registrarRecoRandom(
  slug: string,
  meta: Omit<RecoExibicao, "at" | "via_clique" | "origem">
) {
  return registrarRecoExibida(slug, { ...meta, origem: "random" });
}

export function marcarRecoClique(slug: string, origem?: "galera" | "random") {
  let store = limparExpirados(lerStore(KEY));
  const cur = store[slug];
  if (!cur) {
    store[slug] = {
      posicao: 0,
      origem: origem ?? "galera",
      tem_nota_podcast: false,
      via_clique: true,
      at: Date.now(),
    };
  } else {
    store[slug] = {
      ...cur,
      via_clique: true,
      ...(origem ? { origem } : {}),
    };
  }
  gravarStore(KEY, store);
}

/** Se o álbum foi exibido (lista ou random) nos últimos 14d neste aparelho. */
export function lerAtribuicaoReco(
  slug: string
): (RecoExibicao & { dias_desde_exibicao: number }) | null {
  const store = limparExpirados(lerStore(KEY));
  gravarStore(KEY, store);
  const cur = store[slug];
  if (!cur) return null;
  const dias = (Date.now() - cur.at) / (1000 * 60 * 60 * 24);
  if (dias > DIAS) return null;
  return { ...cur, dias_desde_exibicao: Math.max(0, Math.floor(dias)) };
}

/** @deprecated use lerAtribuicaoReco + removerAtribuicaoReco */
export function consumirAtribuicaoReco(slug: string) {
  return lerAtribuicaoReco(slug);
}

/** Remove a entrada após voto salvo (evita reutilizar a marca). */
export function removerAtribuicaoReco(slug: string) {
  if (typeof window === "undefined") return;
  const store = limparExpirados(lerStore(KEY));
  if (!(slug in store)) return;
  delete store[slug];
  gravarStore(KEY, store);
}

/** Payload para o PUT /voto (campos opcionais de atribuição). */
export function payloadAtribuicaoReco(slug: string): {
  via_reco: "galera" | "random";
  reco_exibido_em: string;
  reco_posicao: number;
} | null {
  const atr = lerAtribuicaoReco(slug);
  if (!atr) return null;
  return {
    via_reco: atr.origem,
    reco_exibido_em: new Date(atr.at).toISOString(),
    reco_posicao: atr.posicao,
  };
}

export function faixaNotasUser(n: number): "8-15" | "16-40" | "40+" | "0-7" {
  if (n < 8) return "0-7";
  if (n <= 15) return "8-15";
  if (n <= 40) return "16-40";
  return "40+";
}
