"use client";

import { useEffect, useId, useState } from "react";
import { AlbumVotosLista } from "@/components/AlbumVotosLista";
import { ScoreBadge } from "@/components/ScoreBadge";
import { VoteDistribution } from "@/components/VoteDistribution";
import type { VotoPublico } from "@/lib/types";

type Aba = "votos" | "distribuicao";

type Props = {
  media: number | null;
  qtdVotos: number;
  votos: VotoPublico[];
  distribuicao: { faixa: string; qtd: number }[];
  autenticado: boolean;
  highlightPadrinhoId?: string | null;
};

export function AlbumPadrinhosVotosModal({
  media,
  qtdVotos,
  votos,
  distribuicao,
  autenticado,
  highlightPadrinhoId = null,
}: Props) {
  const [aberto, setAberto] = useState(Boolean(highlightPadrinhoId));
  const [aba, setAba] = useState<Aba>("votos");
  const tituloId = useId();

  useEffect(() => {
    if (highlightPadrinhoId) {
      setAberto(true);
      setAba("votos");
      return;
    }
    if (typeof window !== "undefined" && window.location.hash === "#votos") {
      setAberto(true);
      setAba("votos");
    }
  }, [highlightPadrinhoId]);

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
        id="votos"
        onClick={() => {
          setAba("votos");
          setAberto(true);
        }}
        className="group min-w-0 flex-1 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cmm-red"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label="Padrinhos — ver votos"
      >
        <ScoreBadge
          label="Padrinhos"
          value={media}
          votos={qtdVotos}
          size="lg"
          detalhe
        />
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
            className="flex max-h-[min(90vh,640px)] w-full max-w-md flex-col rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <div className="flex shrink-0 items-start justify-between gap-3">
              <h2
                id={tituloId}
                className="font-display text-2xl tracking-wide text-cmm-text"
              >
                Notas dos padrinhos
              </h2>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              >
                Fechar
              </button>
            </div>

            <div
              className="mt-4 flex shrink-0 gap-1 border-b border-cmm-border"
              role="tablist"
              aria-label="Detalhe das notas"
            >
              {(
                [
                  { id: "votos" as const, label: "Quem votou" },
                  { id: "distribuicao" as const, label: "Distribuição de votos" },
                ] as const
              ).map((t) => {
                const ativa = aba === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => setAba(t.id)}
                    className={`-mb-px border-b-2 px-2.5 pb-2 text-sm transition ${
                      ativa
                        ? "border-cmm-red text-cmm-text"
                        : "border-transparent text-cmm-muted hover:text-cmm-text"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
              {aba === "votos" ? (
                votos.length === 0 ? (
                  <p className="text-sm text-cmm-muted">Nenhum voto ainda.</p>
                ) : autenticado ? (
                  <AlbumVotosLista
                    votos={votos}
                    highlightPadrinhoId={highlightPadrinhoId}
                  />
                ) : (
                  <p className="text-sm text-cmm-muted">
                    Entre para ver quem votou.
                  </p>
                )
              ) : (
                <VoteDistribution distribuicao={distribuicao} />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
