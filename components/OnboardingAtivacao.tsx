"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  trackOnboardingAlbumClick,
  trackOnboardingAlbumSkip,
  trackOnboardingAlbumSugerido,
  trackOnboardingStart,
} from "@/lib/analytics";
import {
  adicionarSkipSessao,
  cardZeroOculto,
  jaDisparouOnboardingStart,
  marcarOnboardingStart,
  ocultarCardZero,
  slugsSkipSessao,
} from "@/lib/onboarding-client";
import {
  ONBOARDING_META_NOTAS,
  type SugestaoOnboarding,
} from "@/lib/onboarding-pool";
import { PAGE_SHELL } from "@/lib/page-shell";
import { faixaNotasUser } from "@/lib/reco-attribution";

type ApiResp = {
  n_notas: number;
  faltam: number;
  pronto: boolean;
  sugestoes: SugestaoOnboarding[];
};

export function OnboardingAtivacao({ autenticado }: { autenticado: boolean }) {
  const [data, setData] = useState<ApiResp | null>(null);
  const [idx, setIdx] = useState(0);
  const [ocultarDestaque, setOcultarDestaque] = useState(false);

  const carregar = useCallback(async () => {
    if (!autenticado) {
      setData(null);
      return;
    }
    try {
      const skip = [...slugsSkipSessao()].join(",");
      const qs = skip ? `?exceto=${encodeURIComponent(skip)}&qtd=8` : "?qtd=8";
      const res = await fetch(`/api/onboarding/sugestoes${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setData(null);
        return;
      }
      const json = (await res.json()) as ApiResp;
      setData(json);
      setIdx(0);
    } catch {
      setData(null);
    }
  }, [autenticado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    setOcultarDestaque(cardZeroOculto());
  }, []);

  useEffect(() => {
    if (!data || data.pronto) return;
    if (!jaDisparouOnboardingStart()) {
      trackOnboardingStart(faixaNotasUser(data.n_notas));
      marcarOnboardingStart();
    }
  }, [data]);

  const sugestao = data?.sugestoes[idx] ?? null;

  useEffect(() => {
    if (!sugestao || !data || data.pronto) return;
    trackOnboardingAlbumSugerido({
      slug: sugestao.slug,
      motivo_pool: sugestao.motivo_pool,
    });
  }, [sugestao?.slug, data?.pronto]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!autenticado || !data || data.pronto) return null;

  const progresso = Math.min(1, data.n_notas / ONBOARDING_META_NOTAS);
  const mostrarCard = data.n_notas === 0 && sugestao && !ocultarDestaque;

  function pular() {
    if (!sugestao) return;
    trackOnboardingAlbumSkip(sugestao.slug);
    adicionarSkipSessao(sugestao.slug);
    const next = (idx + 1) % Math.max(1, data!.sugestoes.length);
    if (next === 0 || idx + 1 >= data!.sugestoes.length) {
      void carregar();
    } else {
      setIdx(next);
    }
  }

  return (
    <section className={`${PAGE_SHELL} space-y-3 pb-1 pt-5`}>
      <div className="rounded-lg border border-cmm-border/80 bg-cmm-card/50 p-4 sm:p-5">
        <p className="text-sm text-cmm-muted">
          Com {ONBOARDING_META_NOTAS} notas você vê sua afinidade com o podcast
          e discos que combinam com você.
        </p>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-cmm-border"
          role="progressbar"
          aria-valuenow={data.n_notas}
          aria-valuemin={0}
          aria-valuemax={ONBOARDING_META_NOTAS}
          aria-label={`${data.n_notas} de ${ONBOARDING_META_NOTAS} notas`}
        >
          <div
            className="h-full rounded-full bg-cmm-red transition-[width]"
            style={{ width: `${progresso * 100}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-cmm-muted">
          {data.n_notas} / {ONBOARDING_META_NOTAS}
          {data.faltam > 0
            ? ` · faltam ${data.faltam} ${data.faltam === 1 ? "nota" : "notas"}`
            : null}
        </p>

        {mostrarCard && sugestao ? (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <Link
              href={`/album/${sugestao.slug}?onboarding=1`}
              onClick={() => trackOnboardingAlbumClick(sugestao.slug)}
              className="flex min-w-0 flex-1 gap-3 rounded-md border border-cmm-border/60 bg-cmm-bg/40 p-2 transition hover:border-cmm-red"
            >
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded bg-cmm-bg">
                {sugestao.capa_url ? (
                  <Image
                    src={sugestao.capa_url}
                    alt=""
                    fill
                    className="object-cover"
                    sizes="80px"
                    unoptimized
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-cmm-card to-cmm-red/30" />
                )}
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <p className="truncate font-display text-base tracking-wide text-cmm-text">
                  {sugestao.banda}
                </p>
                <p className="truncate text-sm text-cmm-muted">
                  {sugestao.album}
                </p>
                <p className="mt-1 text-[11px] text-cmm-muted/80">
                  podcast{" "}
                  {sugestao.nota_podcast != null
                    ? Number(sugestao.nota_podcast).toFixed(1)
                    : "—"}
                  {" · "}
                  galera{" "}
                  {sugestao.media_padrinhos != null
                    ? Number(sugestao.media_padrinhos).toFixed(1)
                    : "—"}
                  {sugestao.qtd_votos
                    ? ` (${sugestao.qtd_votos} votos)`
                    : null}
                </p>
              </div>
            </Link>
            <div className="flex shrink-0 flex-col justify-center gap-2 sm:w-44">
              <Link
                href={`/album/${sugestao.slug}?onboarding=1`}
                onClick={() => trackOnboardingAlbumClick(sugestao.slug)}
                className="rounded bg-cmm-red px-3 py-2 text-center text-sm font-medium text-white hover:bg-cmm-red-hover"
              >
                Dar minha nota
              </Link>
              <button
                type="button"
                onClick={pular}
                className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
              >
                Não conheço, mostrar outro
              </button>
              <button
                type="button"
                onClick={() => {
                  ocultarCardZero();
                  setOcultarDestaque(true);
                }}
                className="text-center text-[11px] text-cmm-muted/70 hover:text-cmm-muted"
              >
                Agora não
              </button>
            </div>
          </div>
        ) : null}

        <p className="mt-3 text-xs text-cmm-muted">
          <a
            href="#catalog-busca"
            className="text-cmm-red hover:underline"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("catalog-busca")?.focus();
              document
                .getElementById("catalog-busca")
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          >
            Avalie um disco que você conhece
          </a>
          {" · "}
          busca no catálogo abaixo
        </p>
      </div>
    </section>
  );
}
