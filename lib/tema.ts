export const TEMA_STORAGE_KEY = "cmm_tema";
export const TEMA_AVISO_KEY = "cmm_tema_aviso";

export type PreferenciaTema = "sistema" | "light" | "dark";
export type TemaResolvido = "light" | "dark";

export function lerPreferencia(raw: string | null | undefined): PreferenciaTema {
  if (raw === "light" || raw === "dark") return raw;
  return "sistema";
}

export function resolverTema(
  pref: PreferenciaTema,
  sistemaClaro: boolean
): TemaResolvido {
  if (pref === "light" || pref === "dark") return pref;
  return sistemaClaro ? "light" : "dark";
}

/** Script bloqueante no <head>: aplica o tema antes da primeira pintura. */
export const TEMA_BOOT_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(TEMA_STORAGE_KEY)});var t=(s==="light"||s==="dark")?s:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var r=document.documentElement;r.setAttribute("data-tema",t);r.style.colorScheme=t;}catch(e){}})();`;

export function preferenciaAtual(): PreferenciaTema {
  try {
    return lerPreferencia(localStorage.getItem(TEMA_STORAGE_KEY));
  } catch {
    return "sistema";
  }
}

export function sistemaPrefereClaro(): boolean {
  return window.matchMedia("(prefers-color-scheme: light)").matches;
}

export function temaEfetivo(
  pref: PreferenciaTema = preferenciaAtual()
): TemaResolvido {
  return resolverTema(pref, sistemaPrefereClaro());
}

export function aplicarTemaNoDocumento(tema: TemaResolvido): void {
  const root = document.documentElement;
  root.setAttribute("data-tema", tema);
  root.style.colorScheme = tema;
}

export function aplicarPreferencia(pref: PreferenciaTema): void {
  try {
    if (pref === "sistema") localStorage.removeItem(TEMA_STORAGE_KEY);
    else localStorage.setItem(TEMA_STORAGE_KEY, pref);
  } catch {
    /* ignore */
  }
  aplicarTemaNoDocumento(temaEfetivo(pref));
  window.dispatchEvent(new Event("cmm-tema"));
}

export function deveMostrarAvisoTema(): boolean {
  try {
    return localStorage.getItem(TEMA_AVISO_KEY) !== "1";
  } catch {
    return false;
  }
}

export function marcarAvisoTema(): void {
  try {
    localStorage.setItem(TEMA_AVISO_KEY, "1");
  } catch {
    /* ignore */
  }
}
