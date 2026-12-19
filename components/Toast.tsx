"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

type ToastItem = { id: number; mensagem: string; tipo: "ok" | "erro" };

type ToastCtx = {
  toast: (mensagem: string, tipo?: "ok" | "erro") => void;
};

const Ctx = createContext<ToastCtx | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [itens, setItens] = useState<ToastItem[]>([]);

  const toast = useCallback((mensagem: string, tipo: "ok" | "erro" = "ok") => {
    const id = Date.now() + Math.random();
    setItens((prev) => [...prev, { id, mensagem, tipo }]);
    setTimeout(() => {
      setItens((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-[calc(6rem+var(--cmm-tabbar-h,0px)+var(--cmm-a2hs-h,0px)+var(--cmm-player-h,0px)+var(--cmm-safe-dock,0px))] right-[max(1rem,env(safe-area-inset-right,0px))] z-50 flex max-w-sm flex-col gap-2 sm:right-[max(1.5rem,env(safe-area-inset-right,0px))]"
        aria-live="polite"
      >
        {itens.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded border px-4 py-3 text-sm shadow-red-glow ${
              t.tipo === "ok"
                ? "border-cmm-red/60 bg-cmm-card text-cmm-text"
                : "border-red-700 bg-cmm-card text-red-200"
            }`}
            role="status"
          >
            {t.mensagem}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useToast deve ser usado dentro de ToastProvider");
  return ctx;
}
