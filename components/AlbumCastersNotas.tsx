"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { NotaCaveirinha } from "@/components/NotaCaveirinha";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import { ScoreBadge } from "@/components/ScoreBadge";
import type { NotaCasterPublica } from "@/lib/types";

type Props = {
  notaPodcast: number;
  notas: NotaCasterPublica[];
};

export function AlbumCastersNotas({ notaPodcast, notas }: Props) {
  const [aberto, setAberto] = useState(false);
  const tituloId = useId();
  const temCasters = notas.length > 0;

  useEffect(() => {
    if (!aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto]);

  const badge = (
    <ScoreBadge
      label="Podcast"
      value={notaPodcast}
      votos={temCasters ? notas.length : undefined}
      unidade="nota"
      size="lg"
      detalhe={temCasters}
    />
  );

  if (!temCasters) {
    return <div className="min-w-0 flex-1">{badge}</div>;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="group min-w-0 flex-1 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cmm-red"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-label="Podcast — ver notas dos casters"
      >
        {badge}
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
                Notas dos casters
              </h2>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              >
                Fechar
              </button>
            </div>
            <ul className="mt-4 w-full space-y-1.5">
              {notas.map((n) => {
                const corpo = (
                  <>
                    <PadrinhoAvatar
                      nome={n.nome}
                      src={n.foto_url}
                      size={48}
                      ehCaster
                      padrinhoId={n.padrinho_id}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-cmm-text">
                      {n.nome}
                    </span>
                    <NotaCaveirinha
                      value={n.nota}
                      className="shrink-0 font-display text-lg text-cmm-red"
                    />
                  </>
                );

                const className =
                  "flex w-full items-center gap-2.5 rounded-md border border-cmm-border bg-cmm-bg/60 px-2 py-1.5 transition hover:border-cmm-red";

                return (
                  <li key={n.id} className="w-full">
                    {n.href ? (
                      <Link href={n.href} className={className}>
                        {corpo}
                      </Link>
                    ) : (
                      <span className={className}>{corpo}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
