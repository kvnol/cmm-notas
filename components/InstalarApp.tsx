"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { trackA2hs } from "@/lib/analytics";

const STORAGE_DISMISS = "cmm_a2hs_dismissed";
const EVENT_BANNER = "cmm-a2hs-banner";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstalarAppCtx = {
  instalado: boolean;
  bannerVisivel: boolean;
  menuVisivel: boolean;
  instalar: () => void;
  dispensar: () => void;
};

const Ctx = createContext<InstalarAppCtx | null>(null);

function detectInstalled(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return false;
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function isMobileViewport(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}

export function useInstalarApp(): InstalarAppCtx {
  const ctx = useContext(Ctx);
  if (!ctx) {
    return {
      instalado: false,
      bannerVisivel: false,
      menuVisivel: false,
      instalar: () => undefined,
      dispensar: () => undefined,
    };
  }
  return ctx;
}

export function InstalarAppProvider({ children }: { children: ReactNode }) {
  const [montado, setMontado] = useState(false);
  const [instalado, setInstalado] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [iosModal, setIosModal] = useState(false);

  useEffect(() => {
    setMontado(true);
    setInstalado(detectInstalled());
    setMobile(isMobileViewport());
    try {
      setDismissed(localStorage.getItem(STORAGE_DISMISS) === "1");
    } catch {
      setDismissed(false);
    }

    void navigator.serviceWorker
      ?.register("/sw.js")
      .then((reg) => reg.update())
      .catch(() => undefined);

    const mq = window.matchMedia("(max-width: 767px)");
    const onMq = () => setMobile(mq.matches);
    mq.addEventListener("change", onMq);

    const mqStandalone = window.matchMedia("(display-mode: standalone)");
    const onStandalone = () => setInstalado(detectInstalled());
    mqStandalone.addEventListener("change", onStandalone);

    function onBip(e: Event) {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setInstalado(true);
      setPromptEvent(null);
      setIosModal(false);
      trackA2hs("install");
      try {
        localStorage.removeItem(STORAGE_DISMISS);
      } catch {
        /* ignore */
      }
    }

    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      mq.removeEventListener("change", onMq);
      mqStandalone.removeEventListener("change", onStandalone);
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const bannerVisivel = montado && !instalado && !dismissed && mobile;
  const menuVisivel = montado && !instalado && dismissed;
  const bannerViewed = useRef(false);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--cmm-a2hs-h",
      bannerVisivel ? "4.5rem" : "0px"
    );
    window.dispatchEvent(
      new CustomEvent(EVENT_BANNER, { detail: { visivel: bannerVisivel } })
    );
    if (bannerVisivel && !bannerViewed.current) {
      bannerViewed.current = true;
      trackA2hs("view");
    }
  }, [bannerVisivel]);

  const dispensar = useCallback(() => {
    setDismissed(true);
    setIosModal(false);
    trackA2hs("dismiss");
    try {
      localStorage.setItem(STORAGE_DISMISS, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const instalar = useCallback(() => {
    trackA2hs(dismissed ? "menu" : "click");
    if (promptEvent) {
      void promptEvent
        .prompt()
        .then(() => promptEvent.userChoice)
        .then((choice) => {
          setPromptEvent(null);
          if (choice.outcome === "accepted") {
            setInstalado(true);
          }
        })
        .catch(() => undefined);
      return;
    }
    if (isIos()) {
      setIosModal(true);
      return;
    }
    // Sem prompt nativo: instrução genérica no modal iOS-style
    setIosModal(true);
  }, [promptEvent, dismissed]);

  const value = useMemo(
    () => ({
      instalado,
      bannerVisivel,
      menuVisivel,
      instalar,
      dispensar,
    }),
    [instalado, bannerVisivel, menuVisivel, instalar, dispensar]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <InstalarAppBanner />
      {montado && iosModal && (
        <InstrucoesInstalar
          ios={isIos()}
          onClose={() => setIosModal(false)}
        />
      )}
    </Ctx.Provider>
  );
}

function InstalarAppBanner() {
  const { bannerVisivel, instalar, dispensar } = useInstalarApp();
  if (!bannerVisivel) return null;

  return (
    <div
      role="region"
      aria-label="Adicionar à tela inicial"
      className="fixed inset-x-0 z-40 border-t border-cmm-border bg-cmm-card/95 px-3 py-3 backdrop-blur"
      style={{ bottom: "var(--cmm-tabbar-h, 0px)" }}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2 sm:gap-3">
        <p className="min-w-0 flex-1 text-sm leading-snug text-cmm-text">
          Adicione o Padrinhos CMM na tela inicial do celular.
        </p>
        <button
          type="button"
          onClick={instalar}
          className="shrink-0 rounded bg-cmm-red-solid px-3 py-2 text-sm font-medium text-white transition hover:bg-cmm-red-hover"
        >
          Adicionar
        </button>
        <button
          type="button"
          onClick={dispensar}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-cmm-border text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
          aria-label="Fechar aviso"
        >
          <span aria-hidden className="text-lg leading-none">
            ×
          </span>
        </button>
      </div>
    </div>
  );
}

function InstrucoesInstalar({
  ios,
  onClose,
}: {
  ios: boolean;
  onClose: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-4 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="instalar-titulo"
        className="relative z-10 w-full max-w-sm rounded-xl border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
      >
        <h2
          id="instalar-titulo"
          className="font-display text-2xl tracking-wide text-cmm-text"
        >
          Adicionar na home
        </h2>
        {ios ? (
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-cmm-muted">
            <li>
              Toque em{" "}
              <span className="text-cmm-text">Compartilhar</span>{" "}
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="inline-block h-4 w-4 align-text-bottom text-cmm-red"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 16V4" />
                <path d="m8 7 4-4 4 4" />
                <path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
              </svg>{" "}
              na barra do Safari.
            </li>
            <li>
              Role e escolha{" "}
              <span className="text-cmm-text">Adicionar à Tela de Início</span>.
            </li>
            <li>
              Confirme em <span className="text-cmm-text">Adicionar</span>.
            </li>
          </ol>
        ) : (
          <p className="mt-3 text-sm text-cmm-muted">
            No menu do navegador, procure{" "}
            <span className="text-cmm-text">Instalar app</span> ou{" "}
            <span className="text-cmm-text">Adicionar à tela inicial</span>.
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded bg-cmm-red-solid px-3 py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover"
        >
          Entendi
        </button>
      </div>
    </div>,
    document.body
  );
}
