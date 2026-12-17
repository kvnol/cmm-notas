"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  trackOnboarding5Notas,
  trackOnboarding8Notas,
  trackOnboardingAlbumClick,
  trackOnboardingAlbumSkip,
  trackOnboardingAlbumSugerido,
  trackOnboardingPrimeiraNota,
} from "@/lib/analytics";
import {
  adicionarSkipSessao,
  marcarMarco,
  slugsSkipSessao,
} from "@/lib/onboarding-client";
import {
  ONBOARDING_META_NOTAS,
  type SugestaoOnboarding,
} from "@/lib/onboarding-pool";
import { faixaNotasUser } from "@/lib/reco-attribution";

type Props = {
  slugAtual: string;
  /** true quando o voto desta página acabou de ser salvo (ou já existia ao abrir). */
  temNota: boolean;
  /** Contagem de notas *antes* deste voto (para marcos). */
  nNotasAntesDoVoto: number | null;
  votoFoiNovo: boolean;
};

export function OnboardingProximoDisco({
  slugAtual,
  temNota,
  nNotasAntesDoVoto,
  votoFoiNovo,
}: Props) {
  const [sugestoes, setSugestoes] = useState<SugestaoOnboarding[]>([]);
  const [faltam, setFaltam] = useState<number | null>(null);
  const [nNotas, setNNotas] = useState<number | null>(null);
  const [pronto, setPronto] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const skip = [...slugsSkipSessao(), slugAtual].join(",");
      const res = await fetch(
        `/api/onboarding/sugestoes?exceto=${encodeURIComponent(skip)}&qtd=4`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        n_notas: number;
        faltam: number;
        pronto: boolean;
        sugestoes: SugestaoOnboarding[];
      };
      setSugestoes(json.sugestoes.slice(0, 2));
      setFaltam(json.faltam);
      setNNotas(json.n_notas);
      setPronto(json.pronto);
      for (const s of json.sugestoes.slice(0, 2)) {
        trackOnboardingAlbumSugerido({
          slug: s.slug,
          motivo_pool: s.motivo_pool,
        });
      }
    } catch {
      /* */
    }
  }, [slugAtual]);

  useEffect(() => {
    if (!temNota) return;
    void carregar();
  }, [temNota, carregar]);

  useEffect(() => {
    if (!temNota || nNotasAntesDoVoto == null || nNotas == null) return;
    if (votoFoiNovo && nNotasAntesDoVoto === 0 && marcarMarco("primeira")) {
      trackOnboardingPrimeiraNota(slugAtual);
    }
    if (nNotasAntesDoVoto < 5 && nNotas >= 5 && marcarMarco("cinco")) {
      trackOnboarding5Notas(faixaNotasUser(nNotas));
    }
    if (nNotasAntesDoVoto < 8 && nNotas >= 8 && marcarMarco("oito")) {
      trackOnboarding8Notas(faixaNotasUser(nNotas));
    }
  }, [temNota, nNotasAntesDoVoto, nNotas, votoFoiNovo, slugAtual]);

  if (!temNota) return null;

  if (pronto) {
    return (
      <div className="rounded-lg border border-cmm-red/40 bg-cmm-red/10 p-4">
        <p className="font-display text-xl tracking-wide text-cmm-text">
          Pronto — {ONBOARDING_META_NOTAS} notas!
        </p>
        <p className="mt-1 text-sm text-cmm-muted">
          Agora você pode ver a afinidade com o podcast e a lista de bem
          avaliados na home.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/voce-vs-podcast"
            className="rounded bg-cmm-red px-3 py-2 text-sm text-white hover:bg-cmm-red-hover"
          >
            Você vs. Podcast
          </Link>
          <Link
            href="/"
            className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-text hover:border-cmm-red"
          >
            Ver bem avaliados
          </Link>
        </div>
      </div>
    );
  }

  function pular(s: SugestaoOnboarding) {
    trackOnboardingAlbumSkip(s.slug);
    adicionarSkipSessao(s.slug);
    setSugestoes((prev) => prev.filter((x) => x.slug !== s.slug));
    void carregar();
  }

  return (
    <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
      <p className="font-display text-xl tracking-wide text-cmm-text">
        Nota salva!
        {faltam != null && faltam > 0
          ? ` Faltam ${faltam}. Que tal este?`
          : null}
      </p>
      {sugestoes.length === 0 ? (
        <p className="mt-2 text-sm text-cmm-muted">
          Sem sugestão agora.{" "}
          <Link href="/" className="text-cmm-red hover:underline">
            Ir ao catálogo
          </Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sugestoes.map((s) => (
            <li
              key={s.slug}
              className="flex items-center gap-3 rounded-md border border-cmm-border/60 p-2"
            >
              <Link
                href={`/album/${s.slug}?onboarding=1`}
                onClick={() => trackOnboardingAlbumClick(s.slug)}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-cmm-bg">
                  {s.capa_url ? (
                    <Image
                      src={s.capa_url}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="48px"
                      unoptimized
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm text-cmm-text">
                    {s.banda}
                  </p>
                  <p className="truncate text-xs text-cmm-muted">{s.album}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => pular(s)}
                className="shrink-0 text-[11px] text-cmm-muted hover:text-cmm-text"
              >
                Não conheço
              </button>
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/"
        className="mt-3 inline-block text-sm text-cmm-muted hover:text-cmm-red"
      >
        Ir ao catálogo
      </Link>
    </div>
  );
}
