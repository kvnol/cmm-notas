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

export const ANALYTICS_CONSENT_KEY = "cmm_analytics_consent";
export const ANALYTICS_CONSENT_EVENT = "cmm-analytics-consent";

export type AnalyticsConsent = "granted" | "denied";

export function lerAnalyticsConsentimento(): AnalyticsConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (v === "granted" || v === "denied") return v;
    return null;
  } catch {
    return null;
  }
}

export function analyticsConsentido(): boolean {
  return lerAnalyticsConsentimento() === "granted";
}

export function definirAnalyticsConsentimento(valor: AnalyticsConsent): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, valor);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(
    new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: { valor } })
  );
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
  if (!id || typeof window === "undefined" || !analyticsConsentido()) return;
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
  if (!id || typeof window === "undefined" || !analyticsConsentido()) return;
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

export function trackNavClick(
  destino: string,
  local: "header" | "drawer" | "menu" | "tabs"
) {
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

/* ——— Você vs. Podcast / recomendações (sem ID do padrinho) ——— */

export function trackVsPodcastVista(opts: {
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7";
  estado: "completo" | "poucos" | "deslogado";
}) {
  trackEvent("vs_podcast_vista", {
    faixa_notas: opts.faixa_notas,
    estado: opts.estado,
  });
}

export function trackVsPodcastAlbumClick(opts: {
  slug: string;
  bloco: "concordam" | "discordam";
  delta: number;
}) {
  trackEvent("vs_podcast_album_click", {
    item_id: opts.slug,
    bloco: opts.bloco,
    delta: opts.delta,
  });
}

export function trackRecoExibida(opts: {
  slug: string;
  posicao: number;
  origem: "galera" | "random";
  tem_nota_podcast: boolean;
  /** Faixa 8-15 | 16-40 | 40+ (evita reidentificar por contagem exata). */
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7";
}) {
  trackEvent("reco_exibida", {
    item_id: opts.slug,
    posicao: opts.posicao,
    origem: opts.origem,
    tem_nota_podcast: opts.tem_nota_podcast,
    faixa_notas: opts.faixa_notas,
  });
}

export function trackRecoClicada(opts: {
  slug: string;
  posicao: number;
  origem: "galera" | "random";
  tem_nota_podcast: boolean;
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7";
}) {
  trackEvent("reco_clicada", {
    item_id: opts.slug,
    posicao: opts.posicao,
    origem: opts.origem,
    tem_nota_podcast: opts.tem_nota_podcast,
    faixa_notas: opts.faixa_notas,
  });
}

export function trackRecoRandom(opts: { slug: string; posicao: number }) {
  trackEvent("reco_random", {
    item_id: opts.slug,
    posicao: opts.posicao,
  });
}

export function trackRecoDismiss(opts: {
  slug: string;
  posicao: number;
  motivo: "ja_ouvi" | "nao_curto_estilo" | "outro" | "nenhum";
}) {
  trackEvent("reco_dismiss", {
    item_id: opts.slug,
    posicao: opts.posicao,
    motivo: opts.motivo,
  });
}

/* ——— Onboarding 0→8 ——— */

export function trackOnboardingStart(
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7"
) {
  trackEvent("onboarding_start", { faixa_notas });
}

export function trackOnboardingAlbumSugerido(opts: {
  slug: string;
  motivo_pool: "popular" | "medio" | "recente";
}) {
  trackEvent("onboarding_album_sugerido", {
    item_id: opts.slug,
    motivo_pool: opts.motivo_pool,
  });
}

export function trackOnboardingAlbumClick(slug: string) {
  trackEvent("onboarding_album_click", { item_id: slug });
}

export function trackOnboardingAlbumSkip(slug: string) {
  trackEvent("onboarding_album_skip", { item_id: slug });
}

export function trackOnboardingPrimeiraNota(slug: string) {
  trackEvent("onboarding_primeira_nota", { item_id: slug });
}

export function trackOnboarding5Notas(
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7" = "0-7"
) {
  trackEvent("onboarding_5_notas", { faixa_notas });
}

export function trackOnboarding8Notas(
  faixa_notas: "8-15" | "16-40" | "40+" | "0-7" = "8-15"
) {
  trackEvent("onboarding_8_notas", { faixa_notas });
}

export function trackOnboardingTop5Ok() {
  trackEvent("onboarding_top5_ok");
}

export function trackRecoAvaliada14d(opts: {
  slug: string;
  posicao: number;
  /** Origem da *exibição* na seção (galera | random). */
  origem: "galera" | "random";
  tem_nota_podcast: boolean;
  nota: number;
  dias_desde_exibicao: number;
  via_clique_reco: boolean;
  /** De onde o padrinho salvou a nota: seção (clique) vs catálogo/álbum direto. */
  via_voto: "reco" | "catalogo";
}) {
  trackEvent("reco_avaliada_14d", {
    item_id: opts.slug,
    posicao: opts.posicao,
    origem: opts.origem,
    tem_nota_podcast: opts.tem_nota_podcast,
    nota: opts.nota,
    dias_desde_exibicao: opts.dias_desde_exibicao,
    via_clique_reco: opts.via_clique_reco,
    via_voto: opts.via_voto,
  });
}
