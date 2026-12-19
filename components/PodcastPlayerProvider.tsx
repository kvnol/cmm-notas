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
import { capaUrlOtimizada } from "@/lib/capa-url";
import type { PodcastEpisodio } from "@/lib/podcast-rss";

export type NowPlaying = PodcastEpisodio & {
  albumSlug?: string;
  banda?: string;
  albumNome?: string;
  capaUrl?: string | null;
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

type Persisted = {
  ep: NowPlaying;
  currentTime: number;
  wasPlaying: boolean;
  savedAt: number;
};

const PodcastCtx = createContext<Ctx | null>(null);
const STORAGE_KEY = "cmm_now_playing_v1";
const MAX_AGE_MS = 1000 * 60 * 60 * 24; // 24h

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

function lerPersistido(): Persisted | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Persisted;
    if (!data?.ep?.audioUrl || typeof data.currentTime !== "number") return null;
    if (Date.now() - (data.savedAt || 0) > MAX_AGE_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function salvarPersistido(p: Persisted | null) {
  try {
    if (!p) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* ignore quota / private mode */
  }
}

export function PodcastPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const atualRef = useRef<NowPlaying | null>(null);
  const [atual, setAtual] = useState<NowPlaying | null>(null);
  const [tocando, setTocando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [duracaoSec, setDuracaoSec] = useState(0);
  const restoredRef = useRef(false);

  useEffect(() => {
    atualRef.current = atual;
  }, [atual]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--cmm-player-h",
      atual ? "4.75rem" : "0px"
    );
  }, [atual]);

  const tocar = useCallback((ep: NowPlaying) => {
    const audio = audioRef.current;
    if (!audio) return;

    const mesmo = atualRef.current?.audioUrl === ep.audioUrl;
    setAtual(ep);
    atualRef.current = ep;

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
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !atualRef.current) return;
    if (audio.paused) {
      void audio.play().then(
        () => setTocando(true),
        () => setTocando(false)
      );
    } else {
      audio.pause();
      setTocando(false);
    }
  }, []);

  const fechar = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setAtual(null);
    atualRef.current = null;
    setTocando(false);
    setProgresso(0);
    setDuracaoSec(0);
    salvarPersistido(null);
    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = "none";
      } catch {
        /* ignore */
      }
    }
  }, []);

  const seek = useCallback((sec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(sec)) return;
    audio.currentTime = Math.max(0, sec);
    setProgresso(audio.currentTime);
  }, []);

  // Restaurar sessão após reload
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const saved = lerPersistido();
    if (!saved) return;

    const audio = audioRef.current;
    if (!audio) return;

    setAtual(saved.ep);
    atualRef.current = saved.ep;
    audio.src = saved.ep.audioUrl;
    audio.load();

    const aplicarTempo = () => {
      if (Number.isFinite(saved.currentTime) && saved.currentTime > 0) {
        try {
          audio.currentTime = saved.currentTime;
          setProgresso(saved.currentTime);
        } catch {
          /* ignore */
        }
      }
    };

    if (audio.readyState >= 1) aplicarTempo();
    else audio.addEventListener("loadedmetadata", aplicarTempo, { once: true });

    // Não autoplay sem gesto — mostra a barra pausada para retomar
    setTocando(false);
  }, []);

  // Persistir progresso
  useEffect(() => {
    if (!atual) return;
    const id = window.setInterval(() => {
      const audio = audioRef.current;
      if (!audio || !atualRef.current) return;
      salvarPersistido({
        ep: atualRef.current,
        currentTime: audio.currentTime || 0,
        wasPlaying: !audio.paused,
        savedAt: Date.now(),
      });
    }, 4000);
    return () => window.clearInterval(id);
  }, [atual]);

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
      salvarPersistido(null);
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

  // Media Session (lock screen / control center)
  useEffect(() => {
    if (!("mediaSession" in navigator) || !atual) return;

    const titulo =
      atual.banda && atual.albumNome
        ? `${atual.banda} — ${atual.albumNome}`
        : atual.titulo;
    const capaArt = capaUrlOtimizada(atual.capaUrl, 500) ?? atual.capaUrl;
    const artwork: MediaImage[] = capaArt
      ? [{ src: capaArt, sizes: "512x512", type: "image/jpeg" }]
      : [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Ep. ${atual.episodio}${titulo ? ` · ${titulo}` : ""}`,
        artist: "Crazy Metal Mind",
        album: atual.albumNome || "Padrinhos CMM",
        artwork,
      });
    } catch {
      /* ignore */
    }

    const handlers: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ["play", () => {
        const a = audioRef.current;
        if (!a) return;
        void a.play();
      }],
      ["pause", () => {
        audioRef.current?.pause();
      }],
      ["stop", () => {
        fechar();
      }],
      ["seekto", (details) => {
        if (details.seekTime == null) return;
        seek(details.seekTime);
      }],
      ["seekbackward", (details) => {
        const a = audioRef.current;
        if (!a) return;
        seek(Math.max(0, a.currentTime - (details.seekOffset || 10)));
      }],
      ["seekforward", (details) => {
        const a = audioRef.current;
        if (!a) return;
        seek(a.currentTime + (details.seekOffset || 10));
      }],
    ];

    for (const [action, handler] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* action não suportada */
      }
    }

    return () => {
      for (const [action] of handlers) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          /* ignore */
        }
      }
    };
  }, [atual, fechar, seek]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !atual) return;
    navigator.mediaSession.playbackState = tocando ? "playing" : "paused";
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(duracaoSec) || duracaoSec <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: duracaoSec,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(progresso, duracaoSec),
      });
    } catch {
      /* ignore */
    }
  }, [atual, tocando, progresso, duracaoSec]);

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
            bottom:
              "calc(var(--cmm-tabbar-h, 0px) + var(--cmm-a2hs-h, 0px) + var(--cmm-safe-dock, 0px))",
          }}
        >
          <div className="h-0.5 bg-cmm-border" aria-hidden>
            <div
              className="h-full bg-cmm-red-solid transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-6">
            <button
              type="button"
              onClick={toggle}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cmm-red-solid text-white transition hover:bg-cmm-red-hover"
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
