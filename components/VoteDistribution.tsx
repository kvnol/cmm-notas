"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  distribuicao: { faixa: string; qtd: number }[];
  /** Faixa 0–10 a destacar (deep-link notificação nota menor). */
  highlightFaixa?: string | null;
};

const HIGHLIGHT_MS = 3500;

export function VoteDistribution({ distribuicao, highlightFaixa }: Props) {
  const max = Math.max(1, ...distribuicao.map((d) => d.qtd));
  const temVotos = distribuicao.some((d) => d.qtd > 0);
  const alvoRef = useRef<HTMLDivElement | null>(null);
  const [ativo, setAtivo] = useState(Boolean(highlightFaixa));

  useEffect(() => {
    if (!highlightFaixa) return;
    setAtivo(true);
    const tOff = window.setTimeout(() => setAtivo(false), HIGHLIGHT_MS);
    const tScroll = window.setTimeout(() => {
      alvoRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 50);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("vn")) {
        url.searchParams.delete("vn");
        window.history.replaceState(
          {},
          "",
          url.pathname + url.search + url.hash
        );
      }
    } catch {
      /* */
    }
    return () => {
      window.clearTimeout(tOff);
      window.clearTimeout(tScroll);
    };
  }, [highlightFaixa]);

  if (!temVotos) {
    return (
      <p className="text-sm text-cmm-muted">Ainda não há votos dos padrinhos.</p>
    );
  }

  return (
    <div className="space-y-1.5" role="img" aria-label="Distribuição de votos">
      {distribuicao.map((d) => {
        const ehAlvo = Boolean(highlightFaixa && d.faixa === highlightFaixa);
        return (
          <div
            key={d.faixa}
            ref={ehAlvo ? alvoRef : undefined}
            className={`flex items-center gap-2 rounded px-1 py-0.5 text-xs transition-colors ${
              ehAlvo && ativo ? "voto-hl" : ""
            }`}
          >
            <span
              className={`w-6 shrink-0 text-right font-display ${
                ehAlvo && ativo ? "font-semibold text-cmm-red" : "text-cmm-muted"
              }`}
            >
              {d.faixa}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded bg-cmm-border/60">
              <div
                className={`h-full rounded bg-cmm-red transition-all ${
                  ehAlvo && ativo ? "voto-hl-barra" : ""
                }`}
                style={{ width: `${(d.qtd / max) * 100}%` }}
              />
            </div>
            <span
              className={`w-6 shrink-0 ${
                ehAlvo && ativo ? "font-semibold text-cmm-red" : "text-cmm-muted"
              }`}
            >
              {d.qtd}
            </span>
          </div>
        );
      })}
    </div>
  );
}
