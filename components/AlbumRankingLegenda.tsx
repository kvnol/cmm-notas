"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  formatarPosicaoRankingItem,
  hrefPaginaRanking,
  type PosicaoRankingItem,
} from "@/lib/ranking-posicao";

type Highlight = {
  chave: string;
  de: number;
  para: number;
};

type Props = {
  posicoes: PosicaoRankingItem[];
  slug: string;
  highlight?: Highlight | null;
};

const HIGHLIGHT_MS = 3500;

/** Legenda de posição no ranking (média padrinhos), abaixo da capa. */
export function AlbumRankingLegenda({ posicoes, slug, highlight }: Props) {
  const alvoRef = useRef<HTMLSpanElement | null>(null);
  const [ativo, setAtivo] = useState(Boolean(highlight));
  const [mostrarDe, setMostrarDe] = useState(Boolean(highlight));

  useEffect(() => {
    if (!highlight) return;
    setAtivo(true);
    setMostrarDe(true);
    const tSwap = window.setTimeout(() => setMostrarDe(false), 450);
    const tOff = window.setTimeout(() => setAtivo(false), HIGHLIGHT_MS);
    const tScroll = window.setTimeout(() => {
      alvoRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
    // Limpa query da URL sem reload (mantém histórico limpo)
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("rk")) {
        url.searchParams.delete("rk");
        url.searchParams.delete("rk_de");
        url.searchParams.delete("rk_para");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
    } catch {
      /* */
    }
    return () => {
      window.clearTimeout(tSwap);
      window.clearTimeout(tOff);
      window.clearTimeout(tScroll);
    };
  }, [highlight]);

  if (!posicoes.length) return null;

  const subiu =
    highlight != null && highlight.para < highlight.de;
  const desceu =
    highlight != null && highlight.para > highlight.de;

  return (
    <p className="mt-3 text-sm leading-snug text-cmm-muted">
      {posicoes.map((item, idx) => {
        const ehAlvo = Boolean(highlight && item.chave === highlight.chave);
        const posExibida =
          ehAlvo && ativo && mostrarDe && highlight
            ? highlight.de
            : item.posicao;
        const texto = formatarPosicaoRankingItem({
          rotulo: item.rotulo,
          posicao: posExibida,
        });
        const hlClass =
          ehAlvo && ativo
            ? subiu
              ? "ranking-hl ranking-hl-subiu"
              : desceu
                ? "ranking-hl ranking-hl-desceu"
                : "ranking-hl"
            : "";

        return (
          <span key={item.chave}>
            {idx > 0 ? " · " : null}
            <span
              ref={ehAlvo ? alvoRef : undefined}
              className={`inline-block rounded px-1 py-0.5 transition-colors ${hlClass}`}
            >
              {ehAlvo ? (
                <span className="font-medium text-inherit">{texto}</span>
              ) : (
                <Link
                  href={hrefPaginaRanking({ chave: item.chave, slug })}
                  className="transition hover:text-cmm-red"
                  title="Ver no ranking"
                >
                  {texto}
                </Link>
              )}
            </span>
          </span>
        );
      })}
    </p>
  );
}
