/** Estado client do onboarding (sem ID no GA). */

const KEY_START = "cmm_onboarding_start_v1";
const KEY_SKIP = "cmm_onboarding_skip_v1";
const KEY_CARD_HIDE = "cmm_onboarding_card_hide_v1";
const KEY_MARCOS = "cmm_onboarding_marcos_v1";
const MS_24H = 24 * 60 * 60 * 1000;

export function jaDisparouOnboardingStart(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(KEY_START) === "1";
  } catch {
    return false;
  }
}

export function marcarOnboardingStart(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY_START, "1");
  } catch {
    /* */
  }
}

export function slugsSkipSessao(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(KEY_SKIP);
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function adicionarSkipSessao(slug: string): void {
  if (typeof window === "undefined") return;
  const set = slugsSkipSessao();
  set.add(slug);
  try {
    sessionStorage.setItem(KEY_SKIP, JSON.stringify([...set]));
  } catch {
    /* */
  }
}

/** Card destaque 0 notas: esconder até próxima sessão ou 24h. */
export function cardZeroOculto(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(KEY_CARD_HIDE) === "1") return true;
    const raw = localStorage.getItem(KEY_CARD_HIDE);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at)) return false;
    return Date.now() - at < MS_24H;
  } catch {
    return false;
  }
}

export function ocultarCardZero(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY_CARD_HIDE, "1");
    localStorage.setItem(KEY_CARD_HIDE, String(Date.now()));
  } catch {
    /* */
  }
}

type Marcos = { cinco?: boolean; oito?: boolean; primeira?: boolean };

function lerMarcos(): Marcos {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY_MARCOS);
    return raw ? (JSON.parse(raw) as Marcos) : {};
  } catch {
    return {};
  }
}

function gravarMarcos(m: Marcos) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY_MARCOS, JSON.stringify(m));
  } catch {
    /* */
  }
}

export function marcarMarco(chave: keyof Marcos): boolean {
  const m = lerMarcos();
  if (m[chave]) return false;
  m[chave] = true;
  gravarMarcos(m);
  return true;
}
