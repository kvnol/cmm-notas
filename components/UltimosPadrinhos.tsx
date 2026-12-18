"use client";

import Link from "next/link";
import { useRef } from "react";
import type { PadrinhoResumo } from "@/lib/padrinhos-perfil-shared";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { PAGE_SHELL } from "@/lib/page-shell";
import { PadrinhoAvatar } from "./PadrinhoAvatar";

type Props = {
  itens: PadrinhoResumo[];
};

export function UltimosPadrinhos({ itens }: Props) {
  const scroller = useRef<HTMLDivElement>(null);

  if (!itens.length) return null;

  function rolar(dir: -1 | 1) {
    scroller.current?.scrollBy({ left: dir * 220, behavior: "smooth" });
  }

  return (
    <section
      className="border-b border-cmm-border/80 bg-cmm-card/40"
      aria-label="Últimos padrinhos a darem nota"
    >
      <div className={`${PAGE_SHELL} py-4`}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl tracking-wide sm:text-2xl">
            Últimos padrinhos a darem nota
          </h2>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => rolar(-1)}
              className="rounded border border-cmm-border px-2 py-1 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              aria-label="Ver anteriores"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => rolar(1)}
              className="rounded border border-cmm-border px-2 py-1 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              aria-label="Ver próximos"
            >
              ›
            </button>
          </div>
        </div>
        <div
          ref={scroller}
          data-scroll-x=""
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]"
        >
          {itens.map((p) => (
            <Link
              key={p.id}
              href={perfilHref(p.id, p.nickname)}
              className="flex w-[5.5rem] shrink-0 snap-start flex-col items-center gap-1.5 rounded-lg px-1 py-1 text-center transition hover:bg-cmm-bg"
            >
              <PadrinhoAvatar
                nome={p.nome}
                src={p.foto_url}
                size={56}
                papel={p.papel}
                ehCaster={Boolean(p.eh_caster)}
                padrinhoId={p.id}
              />
              <span className="line-clamp-2 w-full text-xs text-cmm-text">
                {p.nome}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
