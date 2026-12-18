"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  formatarPosicaoRankingItem,
  hrefPaginaRanking,
  passosAnimacaoRanking,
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
/** Duração total da contagem (ms). */
const COUNT_MS = 720;

/** Legenda de posição no ranking (média padrinhos), abaixo da capa. */
export function AlbumRankingLegenda({ posicoes, slug, highlight }: Props) {
  const alvoRef = useRef<HTMLSpanElement | null>(null);
  const [ativo, setAtivo] = useState(Boolean(highlight));
  const [posAnimada, setPosAnimada] = useState<number | null>(
    highlight ? highlight.de : null
  );

  useEffect(() => {
    if (!highlight) {
      setPosAnimada(null);
      return;
    }

    setAtivo(true);
    setPosAnimada(highlight.de);

    const passos = passosAnimacaoRanking(highlight.de, highlight.para);
    const stepMs = Math.max(28, Math.floor(COUNT_MS / Math.max(1, passos.length)));
    let i = 0;
    let cancelled = false;

    const tick = window.setInterval(() => {
      if (cancelled) return;
      setPosAnimada(passos[i]);
      i += 1;
      if (i >= passos.length) {
        window.clearInterval(tick);
        setPosAnimada(highlight.para);
      }
    }, stepMs);

    const tOff = window.setTimeout(() => {
      setAtivo(false);
      setPosAnimada(null);
    }, HIGHLIGHT_MS);

    const tScroll = window.setTimeout(() => {
      alvoRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("rk")) {
        url.searchParams.delete("rk");
        url.searchParams.delete("rk_de");
        url.searchParams.delete("rk_para");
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
      cancelled = true;
      window.clearInterval(tick);
      window.clearTimeout(tOff);
      window.clearTimeout(tScroll);
    };
  }, [highlight]);

  if (!posicoes.length) return null;

  const subiu = highlight != null && highlight.para < highlight.de;
  const desceu = highlight != null && highlight.para > highlight.de;

  return (
    <p className="mt-3 text-sm leading-snug text-cmm-muted">
      {posicoes.map((item, idx) => {
        const ehAlvo = Boolean(highlight && item.chave === highlight.chave);
        const posExibida =
          ehAlvo && ativo && posAnimada != null ? posAnimada : item.posicao;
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
                <span className="font-medium tabular-nums text-inherit">
                  {texto}
                </span>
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
