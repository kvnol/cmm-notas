"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import type { VotoPublico } from "@/lib/types";
import { NotaCaveirinha } from "./NotaCaveirinha";

type Props = {
  votos: VotoPublico[];
  /** Padrinho a destacar (deep-link notificação nota menor). */
  highlightPadrinhoId?: string | null;
};

const HIGHLIGHT_MS = 3500;

export function AlbumVotosLista({ votos, highlightPadrinhoId }: Props) {
  const alvoRef = useRef<HTMLLIElement | null>(null);
  const [ativo, setAtivo] = useState(Boolean(highlightPadrinhoId));

  useEffect(() => {
    if (!highlightPadrinhoId) return;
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
      if (url.searchParams.has("vp")) {
        url.searchParams.delete("vp");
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
  }, [highlightPadrinhoId]);

  return (
    <ul className="max-h-[min(50vh,420px)] divide-y divide-cmm-border overflow-y-auto overscroll-contain rounded-lg border border-cmm-border">
      {votos.map((v, i) => {
        const ehAlvo =
          Boolean(highlightPadrinhoId) &&
          v.padrinho_id === highlightPadrinhoId;
        return (
          <li
            key={`${v.padrinho_id ?? v.padrinho_nome}-${i}`}
            ref={ehAlvo ? alvoRef : undefined}
            className={`flex items-center justify-between px-4 py-2.5 text-sm transition-colors ${
              ehAlvo && ativo ? "voto-hl" : ""
            }`}
          >
            {v.padrinho_id ? (
              <Link
                href={perfilHref(v.padrinho_id)}
                className={`transition hover:text-cmm-red ${
                  ehAlvo && ativo ? "font-semibold text-cmm-red" : ""
                }`}
              >
                {v.padrinho_nome}
              </Link>
            ) : (
              <span
                className={
                  ehAlvo && ativo ? "font-semibold text-cmm-red" : undefined
                }
              >
                {v.padrinho_nome}
              </span>
            )}
            <NotaCaveirinha
              value={v.nota}
              className="font-display text-lg text-cmm-red"
            />
          </li>
        );
      })}
    </ul>
  );
}
