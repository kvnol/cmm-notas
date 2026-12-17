"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  trackVsPodcastAlbumClick,
  trackVsPodcastVista,
} from "@/lib/analytics";
import { faixaNotasUser } from "@/lib/reco-attribution";
import { PAGE_SHELL } from "@/lib/page-shell";
import {
  formatarNotaMeio,
  type ComparacaoVsPodcast,
  type ItemVsPodcast,
  VS_PODCAST_MIN_NOTAS,
} from "@/lib/voce-vs-podcast";
import { useAuthModal } from "./AuthProvider";

type Props = {
  autenticado: boolean;
  comparacao: ComparacaoVsPodcast | null;
};

function AlbumLinha({
  item,
  rank,
  bloco,
  mostrarDirecao,
}: {
  item: ItemVsPodcast;
  rank: number;
  bloco: "concordam" | "discordam";
  mostrarDirecao: boolean;
}) {
  const deltaAbs = Math.abs(item.delta);
  const detalhe = mostrarDirecao
    ? `você deu ${formatarNotaMeio(item.nota_user)}, o podcast deu ${formatarNotaMeio(item.nota_podcast)}`
    : `você ${formatarNotaMeio(item.nota_user)} · podcast ${formatarNotaMeio(item.nota_podcast)}`;

  return (
    <li>
      <Link
        href={`/album/${item.slug}`}
        className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80"
        onClick={() =>
          trackVsPodcastAlbumClick({
            slug: item.slug,
            bloco,
            delta: Number(item.delta.toFixed(2)),
          })
        }
      >
        <span className="w-6 shrink-0 text-right font-display text-base text-cmm-muted">
          {rank}
        </span>
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cmm-bg">
          {item.capa_url ? (
            <Image
              src={item.capa_url}
              alt=""
              fill
              className="object-cover"
              sizes="40px"
              unoptimized
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-cmm-card to-cmm-red/30" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm tracking-wide text-cmm-text">
            {item.banda}
          </p>
          <p className="truncate text-xs text-cmm-muted">{item.album}</p>
          <p className="truncate text-[11px] text-cmm-muted/80">{detalhe}</p>
        </div>
        <span className="shrink-0 font-display text-lg text-cmm-red">
          {deltaAbs < 0.05
            ? "Δ 0"
            : `Δ ${item.delta > 0 ? "+" : "−"}${formatarNotaMeio(deltaAbs)}`}
        </span>
      </Link>
    </li>
  );
}

function BlocoLista({
  titulo,
  itens,
  bloco,
  empty,
  mostrarDirecao,
}: {
  titulo: string;
  itens: ItemVsPodcast[];
  bloco: "concordam" | "discordam";
  empty: string;
  mostrarDirecao: boolean;
}) {
  return (
    <section className="rounded-lg border border-cmm-border/80 bg-cmm-card/40 p-4 sm:p-5">
      <h2 className="font-display text-xl tracking-wide text-cmm-text sm:text-2xl">
        {titulo}
      </h2>
      {itens.length === 0 ? (
        <p className="mt-3 text-sm text-cmm-muted">{empty}</p>
      ) : (
        <ol className="mt-3 space-y-0.5">
          {itens.map((item, i) => (
            <AlbumLinha
              key={item.slug}
              item={item}
              rank={i + 1}
              bloco={bloco}
              mostrarDirecao={mostrarDirecao}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

export function VoceVsPodcastClient({ autenticado, comparacao }: Props) {
  const { openAuth } = useAuthModal();
  const router = useRouter();

  const estado = !autenticado
    ? "deslogado"
    : comparacao?.pronto
      ? "completo"
      : "poucos";
  const nNotas = comparacao?.nNotas ?? 0;

  useEffect(() => {
    trackVsPodcastVista({ faixa_notas: faixaNotasUser(nNotas), estado });
  }, [nNotas, estado]);

  if (!autenticado) {
    return (
      <div className={`${PAGE_SHELL} py-16 text-center`}>
        <h1 className="font-display text-4xl tracking-wide">
          Você vs. Podcast
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-cmm-muted">
          Entre como padrinho para comparar suas notas com as do Crazy Metal
          Mind.
        </p>
        <button
          type="button"
          onClick={() =>
            openAuth({
              onSuccess: () => router.refresh(),
            })
          }
          className="mt-6 rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
        >
          Entrar
        </button>
      </div>
    );
  }

  if (!comparacao) {
    return (
      <div className={`${PAGE_SHELL} py-16 text-center`}>
        <h1 className="font-display text-4xl tracking-wide">
          Você vs. Podcast
        </h1>
        <p className="mt-3 text-sm text-cmm-muted">
          Não foi possível carregar suas notas. Tente de novo em instantes.
        </p>
      </div>
    );
  }

  if (!comparacao.pronto) {
    const progresso = Math.min(1, nNotas / VS_PODCAST_MIN_NOTAS);
    return (
      <div className={`${PAGE_SHELL} max-w-xl py-12 sm:py-16`}>
        <h1 className="font-display text-4xl tracking-wide text-cmm-text">
          Você vs. Podcast
        </h1>
        <p className="mt-3 text-sm text-cmm-muted">
          Poucos dados — faltam{" "}
          <span className="text-cmm-text">{comparacao.faltam}</span>{" "}
          {comparacao.faltam === 1 ? "nota" : "notas"} para ver sua afinidade
          com o podcast.
        </p>
        <div
          className="mt-6 h-2 overflow-hidden rounded-full bg-cmm-border"
          role="progressbar"
          aria-valuenow={nNotas}
          aria-valuemin={0}
          aria-valuemax={VS_PODCAST_MIN_NOTAS}
          aria-label={`Progresso: ${nNotas} de ${VS_PODCAST_MIN_NOTAS} notas`}
        >
          <div
            className="h-full rounded-full bg-cmm-red transition-[width]"
            style={{ width: `${progresso * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-cmm-muted">
          {nNotas} / {VS_PODCAST_MIN_NOTAS} notas
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
        >
          Dar nota
        </Link>
      </div>
    );
  }

  const pct = comparacao.afinidadePercentual;
  const maeTxt =
    comparacao.mae == null ? null : formatarNotaMeio(comparacao.mae);

  return (
    <div className={`${PAGE_SHELL} space-y-8 py-8 sm:py-10`}>
      <header>
        <h1 className="font-display text-4xl tracking-wide text-cmm-text sm:text-5xl">
          Você vs. Podcast
        </h1>
        {pct != null && comparacao.nComparaveis > 0 ? (
          <div className="mt-3 max-w-2xl">
            <p className="font-display text-3xl tracking-wide text-cmm-text sm:text-4xl">
              <span className="text-cmm-red">{pct}%</span>
              <span className="ml-2 text-lg text-cmm-muted sm:text-xl">
                de afinidade de notas com o podcast
              </span>
            </p>
            <p className="mt-2 text-sm text-cmm-muted">
              Com base em {comparacao.nComparaveis}{" "}
              {comparacao.nComparaveis === 1 ? "álbum" : "álbuns"} que os dois
              notaram
              {maeTxt != null ? (
                <>
                  {" "}
                  · divergência média {maeTxt} pts
                </>
              ) : null}
              . Não é o anel de compatibilidade entre padrinhos.
            </p>
          </div>
        ) : (
          <p className="mt-3 max-w-2xl text-sm text-cmm-muted">
            Ainda não há álbuns com nota sua e do podcast para comparar.
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <BlocoLista
          titulo="Onde vocês mais batem"
          itens={comparacao.concordam}
          bloco="concordam"
          empty="Nenhuma concordância forte (|Δ| ≤ 1) por enquanto."
          mostrarDirecao={false}
        />
        <BlocoLista
          titulo="Onde vocês mais discordam"
          itens={comparacao.discordam}
          bloco="discordam"
          empty="Nenhuma discórdia relevante (|Δ| ≥ 1,5) por enquanto."
          mostrarDirecao
        />
      </div>
    </div>
  );
}
