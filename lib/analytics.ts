/**
 * Google Analytics 4 — eventos e funis do Padrinhos CMM.
 * Só dispara se NEXT_PUBLIC_GA_MEASUREMENT_ID estiver definido.
 */

export type GaParams = Record<
  string,
  string | number | boolean | null | undefined
>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function gaMeasurementId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  if (!id || id === "G-XXXXXXXXXX") return undefined;
  return id;
}

function limparParams(params?: GaParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!params) return out;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return out;
}

const filaGtag: Array<() => void> = [];
let esperaGtag: ReturnType<typeof setInterval> | null = null;

function gtagDisponivel(): boolean {
  return typeof window !== "undefined" && typeof window.gtag === "function";
}

/** O stub do gtag só existe depois do Script afterInteractive — a 1ª pageview enfileira. */
export function avisarGtagPronto(): void {
  if (!gtagDisponivel()) return;
  if (esperaGtag) {
    clearInterval(esperaGtag);
    esperaGtag = null;
  }
  const pendentes = filaGtag.splice(0, filaGtag.length);
  for (const fn of pendentes) fn();
}

function comGtag(fn: () => void): void {
  if (gtagDisponivel()) {
    fn();
    return;
  }
  if (typeof window === "undefined") return;
  filaGtag.push(fn);
  if (esperaGtag) return;
  esperaGtag = setInterval(() => {
    if (gtagDisponivel()) avisarGtagPronto();
  }, 80);
  setTimeout(() => {
    if (esperaGtag) {
      clearInterval(esperaGtag);
      esperaGtag = null;
    }
  }, 8000);
}

/** Pageview SPA (App Router). */
export function trackPageView(path: string, title?: string) {
  const id = gaMeasurementId();
  if (!id || typeof window === "undefined") return;
  comGtag(() => {
    window.gtag?.("event", "page_view", {
      page_path: path,
      page_title: title ?? window.document.title,
      page_location: window.location.href,
      send_to: id,
    });
  });
}

/** Evento genérico GA4. */
export function trackEvent(name: string, params?: GaParams) {
  const id = gaMeasurementId();
  if (!id || typeof window === "undefined") return;
  comGtag(() => {
    window.gtag?.("event", name, {
      ...limparParams(params),
      send_to: id,
    });
  });
}

/* ——— Funil de autenticação ——— */

export function trackLoginStart(origem?: string) {
  trackEvent("login_start", { method: "telefone", origem: origem ?? "modal" });
}

export function trackLoginStep(passo: string) {
  trackEvent("login_step", { passo });
}

export function trackLoginSuccess(method: "telefone" | "senha" | "totp" | "cadastro") {
  trackEvent("login", { method });
}

export function trackSignUp() {
  trackEvent("sign_up", { method: "telefone" });
}

export function trackLoginFail(passo: string, motivo?: string) {
  trackEvent("login_fail", { passo, motivo: motivo?.slice(0, 80) });
}

/* ——— Catálogo / álbum ——— */

export function trackSearch(termo: string, resultados?: number) {
  trackEvent("search", {
    search_term: termo.slice(0, 100),
    ...(typeof resultados === "number" ? { results: resultados } : {}),
  });
}

export function trackFilter(params: {
  ordem?: string;
  tem_busca?: boolean;
  qtd_filtros?: number;
  filtro_nota?: string;
}) {
  trackEvent("catalog_filter", params);
}

export function trackSelectAlbum(slug: string, banda?: string) {
  trackEvent("select_content", {
    content_type: "album",
    item_id: slug,
    item_name: banda?.slice(0, 100),
  });
}

export function trackModoRandom(slug?: string) {
  trackEvent("modo_random", { item_id: slug });
}

export function trackNavClick(destino: string, local: "header" | "drawer" | "menu") {
  trackEvent("nav_click", { link_url: destino, local });
}

/* ——— Engajamento (padrinho) ——— */

export function trackVote(opts: {
  slug: string;
  nota?: number;
  acao: "salvar" | "atualizar" | "remover";
  offline?: boolean;
}) {
  trackEvent("vote", {
    item_id: opts.slug,
    value: opts.nota,
    acao: opts.acao,
    offline: Boolean(opts.offline),
  });
}

export function trackComment(opts: {
  slug: string;
  acao: "criar" | "responder" | "editar" | "remover" | "reagir" | "fixar";
  offline?: boolean;
}) {
  trackEvent("comment", {
    item_id: opts.slug,
    acao: opts.acao,
    offline: Boolean(opts.offline),
  });
}

export function trackTopNota(opts: {
  tipo: string;
  acao: "salvar" | "remover";
  offline?: boolean;
}) {
  trackEvent("top_nota", {
    content_type: opts.tipo,
    acao: opts.acao,
    offline: Boolean(opts.offline),
  });
}

export function trackBattleVote(opts: {
  slug: string;
  offline?: boolean;
}) {
  trackEvent("battle_vote", {
    item_id: opts.slug,
    offline: Boolean(opts.offline),
  });
}

/* ——— PWA / install ——— */

export function trackA2hs(acao: "view" | "click" | "dismiss" | "install" | "menu") {
  trackEvent("a2hs", { acao });
}

/* ——— Offline sync ——— */

export function trackOfflineQueued(label: string) {
  trackEvent("offline_queued", { label: label.slice(0, 80) });
}

export function trackOfflineSynced(publicados: number) {
  trackEvent("offline_synced", { value: publicados });
}
