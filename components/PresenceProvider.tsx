"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { PRESENCA_ONLINE_MS } from "@/lib/presenca-shared";

const HEARTBEAT_THROTTLE_MS = 45_000;
const POLL_MS = 30_000;
const TICK_MS = 10_000;

const PresenceContext = createContext<ReadonlySet<string>>(new Set());

export function useIsOnline(padrinhoId?: string | null): boolean {
  const ids = useContext(PresenceContext);
  if (!padrinhoId) return false;
  return ids.has(padrinhoId);
}

function mapaDeItens(
  itens: { id: string; presenca_em: string }[]
): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of itens) {
    const t = Date.parse(it.presenca_em);
    if (!Number.isFinite(t)) continue;
    m.set(it.id, t);
  }
  return m;
}

function idsVivos(
  mapa: Map<string, number>,
  agora: number,
  janelaMs: number
): Set<string> {
  const s = new Set<string>();
  for (const [id, em] of mapa) {
    if (agora - em < janelaMs) s.add(id);
  }
  return s;
}

export function PresenceProvider({ children }: { children: ReactNode }) {
  const [mapa, setMapa] = useState<Map<string, number>>(() => new Map());
  const [agora, setAgora] = useState(() => Date.now());
  const [autenticado, setAutenticado] = useState(false);
  const [janelaMs, setJanelaMs] = useState(PRESENCA_ONLINE_MS);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/presenca", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ids?: string[];
        itens?: { id: string; presenca_em: string }[];
        online_ms?: number;
      };
      if (
        typeof data.online_ms === "number" &&
        Number.isFinite(data.online_ms) &&
        data.online_ms > 0
      ) {
        setJanelaMs(data.online_ms);
      }
      if (Array.isArray(data.itens)) {
        setMapa(mapaDeItens(data.itens));
        return;
      }
      // fallback legado
      if (Array.isArray(data.ids)) {
        const now = Date.now();
        setMapa(new Map(data.ids.map((id) => [id, now])));
      }
    } catch {
      /* */
    }
  }, []);

  const heartbeat = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    try {
      const res = await fetch("/api/me/presenca", { method: "POST" });
      if (res.status === 401) {
        setAutenticado(false);
        return;
      }
      if (res.ok) {
        setAutenticado(true);
        void carregar();
      }
    } catch {
      /* */
    }
  }, [carregar]);

  useEffect(() => {
    let cancelado = false;
    void fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { autenticado?: boolean }) => {
        if (cancelado) return;
        if (data.autenticado) {
          setAutenticado(true);
          void heartbeat();
        }
      })
      .catch(() => {
        /* */
      });
    void carregar();
    return () => {
      cancelado = true;
    };
  }, [carregar, heartbeat]);

  // Heartbeat só com interação real (não fica vivo só com a aba aberta).
  useEffect(() => {
    if (!autenticado) return;
    let lastSent = 0;

    function tentarEnviar(forcar = false) {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (!forcar && now - lastSent < HEARTBEAT_THROTTLE_MS) return;
      lastSent = now;
      void heartbeat();
    }

    function onActivity() {
      tentarEnviar(false);
    }

    function onVis() {
      if (document.visibilityState === "visible") {
        lastSent = 0;
        tentarEnviar(true);
      }
    }

    const opts: AddEventListenerOptions = { passive: true };
    window.addEventListener("pointerdown", onActivity, opts);
    window.addEventListener("keydown", onActivity, opts);
    window.addEventListener("scroll", onActivity, opts);
    window.addEventListener("touchstart", onActivity, opts);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("scroll", onActivity);
      window.removeEventListener("touchstart", onActivity);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [autenticado, heartbeat]);

  useEffect(() => {
    const t = window.setInterval(() => void carregar(), POLL_MS);
    return () => window.clearInterval(t);
  }, [carregar]);

  // Expira localmente mesmo se o poll atrasar.
  useEffect(() => {
    const t = window.setInterval(() => setAgora(Date.now()), TICK_MS);
    return () => window.clearInterval(t);
  }, []);

  const value = useMemo(
    () => idsVivos(mapa, agora, janelaMs),
    [mapa, agora, janelaMs]
  );

  return (
    <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>
  );
}
