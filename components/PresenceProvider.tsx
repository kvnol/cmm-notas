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

const HEARTBEAT_MS = 45_000;
const POLL_MS = 30_000;

const PresenceContext = createContext<ReadonlySet<string>>(new Set());

export function useIsOnline(padrinhoId?: string | null): boolean {
  const ids = useContext(PresenceContext);
  if (!padrinhoId) return false;
  return ids.has(padrinhoId);
}

export function PresenceProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set());
  const [autenticado, setAutenticado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/presenca", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { ids?: string[] };
      setIds(new Set(Array.isArray(data.ids) ? data.ids : []));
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

  useEffect(() => {
    if (!autenticado) return;
    const t = window.setInterval(() => void heartbeat(), HEARTBEAT_MS);
    function onVis() {
      if (document.visibilityState === "visible") void heartbeat();
    }
    function onFocus() {
      void heartbeat();
    }
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [autenticado, heartbeat]);

  useEffect(() => {
    const t = window.setInterval(() => void carregar(), POLL_MS);
    return () => window.clearInterval(t);
  }, [carregar]);

  const value = useMemo(() => ids, [ids]);

  return (
    <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>
  );
}
