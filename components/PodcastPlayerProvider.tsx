"use client";

import Link from "next/link";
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
import type { PodcastEpisodio } from "@/lib/podcast-rss";

export type NowPlaying = PodcastEpisodio & {
  albumSlug?: string;
  banda?: string;
  albumNome?: string;
};

type Ctx = {
  atual: NowPlaying | null;
  tocando: boolean;
  progresso: number;
  duracaoSec: number;
  tocar: (ep: NowPlaying) => void;
  toggle: () => void;
  fechar: () => void;
  seek: (sec: number) => void;
};

const PodcastCtx = createContext<Ctx | null>(null);

export function usePodcastPlayer(): Ctx {
  const ctx = useContext(PodcastCtx);
  if (!ctx) {
    throw new Error("usePodcastPlayer deve ser usado dentro de PodcastPlayerProvider");
  }
  return ctx;
}

/** Seguro fora do provider (retorna null). */
export function usePodcastPlayerOpcional(): Ctx | null {
  return useContext(PodcastCtx);
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function PodcastPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [atual, setAtual] = useState<NowPlaying | null>(null);
  const [tocando, setTocando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [duracaoSec, setDuracaoSec] = useState(0);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--cmm-player-h",
      atual ? "4.75rem" : "0px"
    );
    document.body.style.paddingBottom = atual
      ? "calc(4.75rem + var(--cmm-a2hs-h, 0px))"
      : "";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [atual]);

  const tocar = useCallback((ep: NowPlaying) => {
    const audio = audioRef.current;
    if (!audio) return;

    const mesmo = atual?.audioUrl === ep.audioUrl;
    setAtual(ep);

    if (!mesmo) {
      audio.src = ep.audioUrl;
      audio.load();
      setProgresso(0);
      setDuracaoSec(0);
    }

    void audio.play().then(
      () => setTocando(true),
      () => setTocando(false)
    );
  }, [atual?.audioUrl]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !atual) return;
    if (audio.paused) {
      void audio.play().then(
        () => setTocando(true),
        () => setTocando(false)
      );
    } else {
      audio.pause();
      setTocando(false);
    }
  }, [atual]);

  const fechar = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setAtual(null);
    setTocando(false);
    setProgresso(0);
    setDuracaoSec(0);
  }, []);

  const seek = useCallback((sec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(sec)) return;
    audio.currentTime = Math.max(0, sec);
    setProgresso(audio.currentTime);
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    function onTime() {
      setProgresso(audio!.currentTime);
    }
    function onMeta() {
      setDuracaoSec(audio!.duration || 0);
    }
    function onPlay() {
      setTocando(true);
    }
    function onPause() {
      setTocando(false);
    }
    function onEnded() {
      setTocando(false);
      setProgresso(0);
    }

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  const value = useMemo(
    () => ({
      atual,
      tocando,
      progresso,
      duracaoSec,
      tocar,
      toggle,
      fechar,
      seek,
    }),
    [atual, tocando, progresso, duracaoSec, tocar, toggle, fechar, seek]
  );

  const tituloBarra =
    atual?.banda && atual?.albumNome
      ? `${atual.banda} — ${atual.albumNome}`
      : atual?.titulo ?? "";

  const pct =
    duracaoSec > 0 ? Math.min(100, (progresso / duracaoSec) * 100) : 0;

  return (
    <PodcastCtx.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="none" className="hidden" />
      {atual && (
        <div
          role="region"
          aria-label="Player do podcast"
          className="fixed inset-x-0 z-40 border-t border-cmm-border bg-cmm-card/95 backdrop-blur"
          style={{
            bottom: "var(--cmm-a2hs-h, 0px)",
          }}
        >
          <div
            className="h-0.5 bg-cmm-border"
            aria-hidden
          >
            <div
              className="h-full bg-cmm-red transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-6">
            <button
              type="button"
              onClick={toggle}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cmm-red text-white transition hover:bg-cmm-red-hover"
              aria-label={tocando ? "Pausar" : "Reproduzir"}
            >
              {tocando ? (
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5L8 5.5z" />
                </svg>
              )}
            </button>

            <div className="min-w-0 flex-1">
              {atual.albumSlug ? (
                <Link
                  href={`/album/${atual.albumSlug}`}
                  className="block truncate text-sm font-medium text-cmm-text hover:text-cmm-red"
                >
                  Ep. {atual.episodio}
                  {tituloBarra ? ` · ${tituloBarra}` : ""}
                </Link>
              ) : (
                <p className="truncate text-sm font-medium text-cmm-text">
                  Ep. {atual.episodio}
                  {tituloBarra ? ` · ${tituloBarra}` : ""}
                </p>
              )}
              <div className="mt-0.5 flex items-center gap-2">
                <span className="text-[11px] tabular-nums text-cmm-muted">
                  {formatTime(progresso)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duracaoSec || 0}
                  step={1}
                  value={Math.min(progresso, duracaoSec || 0)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="h-1 w-full max-w-xs accent-cmm-red"
                  aria-label="Posição do áudio"
                />
                <span className="text-[11px] tabular-nums text-cmm-muted">
                  {formatTime(duracaoSec)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={fechar}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-cmm-border text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
              aria-label="Fechar player"
            >
              <span aria-hidden className="text-lg leading-none">
                ×
              </span>
            </button>
          </div>
        </div>
      )}
    </PodcastCtx.Provider>
  );
}
