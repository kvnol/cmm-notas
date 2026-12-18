"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import type { NotaCasterPublica } from "@/lib/types";

type Props = {
  notas: NotaCasterPublica[];
};

export function AlbumCastersNotas({ notas }: Props) {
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

  if (!notas.length) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-1 self-start text-left text-[11px] text-cmm-red underline-offset-2 transition hover:underline"
      >
        ver notas dos casters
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
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-cmm-text">
                      {n.nome}
                    </span>
                    <span className="shrink-0 font-display text-lg text-cmm-red">
                      {n.nota.toFixed(1)}
                    </span>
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
