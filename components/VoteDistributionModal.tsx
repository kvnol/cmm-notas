"use client";

import { useEffect, useId, useState } from "react";
import { VoteDistribution } from "@/components/VoteDistribution";

type Props = {
  distribuicao: { faixa: string; qtd: number }[];
};

export function VoteDistributionModal({ distribuicao }: Props) {
  const [aberto, setAberto] = useState(false);
  const tituloId = useId();

  useEffect(() => {
    if (!aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto]);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-sm text-cmm-red underline-offset-2 transition hover:underline"
      >
        Distribuição de votos
      </button>

      {aberto ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAberto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
            className="w-full max-w-md rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id={tituloId}
                className="font-display text-2xl tracking-wide text-cmm-text"
              >
                Distribuição de votos
              </h2>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              >
                Fechar
              </button>
            </div>
            <div className="mt-4">
              <VoteDistribution distribuicao={distribuicao} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
