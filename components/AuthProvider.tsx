"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { trackLoginStart } from "@/lib/analytics";
import { AuthModal } from "./AuthModal";

export type PendingVote = { slug: string; nota: number };

type AuthCtx = {
  openAuth: (opts?: {
    pendingVote?: PendingVote | null;
    onSuccess?: () => void;
  }) => void;
  closeAuth: () => void;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [pendingVote, setPendingVote] = useState<PendingVote | null>(null);
  const [onSuccess, setOnSuccess] = useState<(() => void) | null>(null);

  const openAuth = useCallback(
    (opts?: { pendingVote?: PendingVote | null; onSuccess?: () => void }) => {
      setPendingVote(opts?.pendingVote ?? null);
      setOnSuccess(() => opts?.onSuccess ?? null);
      setAberto(true);
      trackLoginStart(opts?.pendingVote ? "voto_pendente" : "entrar");
    },
    []
  );

  const closeAuth = useCallback(() => {
    setAberto(false);
    setPendingVote(null);
    setOnSuccess(null);
  }, []);

  const value = useMemo(
    () => ({ openAuth, closeAuth }),
    [openAuth, closeAuth]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <AuthModal
        aberto={aberto}
        pendingVote={pendingVote}
        onClose={closeAuth}
        onSuccess={() => {
          onSuccess?.();
          closeAuth();
        }}
      />
    </Ctx.Provider>
  );
}

export function useAuthModal() {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useAuthModal deve ser usado dentro de AuthProvider");
  }
  return ctx;
}
