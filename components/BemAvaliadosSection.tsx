"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  trackRecoClicada,
  trackRecoDismiss,
  trackRecoExibida,
  trackRecoRandom,
} from "@/lib/analytics";
import {
  faixaNotasUser,
  marcarRecoClique,
  registrarRecoExibida,
  registrarRecoRandom,
} from "@/lib/reco-attribution";
import type { ItemReco, ListaReco } from "@/lib/reco-camada1";
import { PAGE_SHELL } from "@/lib/page-shell";
import { CapaImage } from "./CapaImage";
import { useToast } from "./Toast";

type Motivo = "ja_ouvi" | "nao_curto_estilo" | "outro" | "nenhum";

type SectionProps = {
  autenticado: boolean;
  /** Sem PAGE_SHELL — encaixe entre filtros e grade do catálogo. */
  embutido?: boolean;
};

function formatGalera(n: number) {
  return Number(n).toFixed(1);
}

function RecoCard({
  item,
  nNotasUser,
  onDismiss,
}: {
  item: ItemReco;
  nNotasUser: number;
  onDismiss: (item: ItemReco) => void;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const visto = useRef(false);
  const temPod = item.nota_podcast != null;
  const faixa = faixaNotasUser(nNotasUser);

  useEffect(() => {
    const el = ref.current;
    if (!el || visto.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        if (!hit || visto.current) return;
        visto.current = true;
        const { dispararGaExibida } = registrarRecoExibida(item.slug, {
          posicao: item.posicao,
          origem: "galera",
          tem_nota_podcast: temPod,
        });
        if (dispararGaExibida) {
          trackRecoExibida({
            slug: item.slug,
            posicao: item.posicao,
            origem: "galera",
            tem_nota_podcast: temPod,
            faixa_notas: faixa,
          });
        }
        io.disconnect();
      },
      { root: null, rootMargin: "0px", threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [item.slug, item.posicao, temPod, faixa]);

  function onClickAlbum() {
    marcarRecoClique(item.slug, "galera");
    trackRecoClicada({
      slug: item.slug,
      posicao: item.posicao,
      origem: "galera",
      tem_nota_podcast: temPod,
      faixa_notas: faixa,
    });
  }

  return (
    <article
      ref={ref}
      className="flex w-[9.5rem] shrink-0 flex-col overflow-hidden rounded-lg border border-cmm-border/70 bg-cmm-card/50 sm:w-[10.5rem]"
    >
      <Link
        href={`/album/${item.slug}`}
        onClick={onClickAlbum}
        className="group block"
      >
        <div className="relative aspect-square bg-cmm-bg">
          {item.capa_url ? (
            <CapaImage
              src={item.capa_url}
              alt=""
              fill
              lado={250}
              className="object-cover transition group-hover:opacity-90"
              sizes="168px"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-cmm-card to-cmm-red/25" />
          )}
        </div>
        <div className="space-y-1 p-2.5">
          <p className="truncate font-display text-sm tracking-wide text-cmm-text">
            {item.banda}
          </p>
          <p className="truncate text-xs text-cmm-muted">{item.album}</p>
          <p className="text-[11px] text-cmm-muted/90">
            podcast{" "}
            {item.nota_podcast != null
              ? Number(item.nota_podcast).toFixed(1)
              : "—"}
            {" · "}
            galera {formatGalera(item.media_padrinhos)}
            <span className="text-cmm-muted/70">
              {" "}
              ({item.qtd_votos} {item.qtd_votos === 1 ? "voto" : "votos"})
            </span>
          </p>
          {item.predicao_texto ? (
            <p className="text-[11px] italic leading-snug text-cmm-muted/70">
              {item.predicao_texto}
            </p>
          ) : null}
        </div>
      </Link>
      <div className="mt-auto border-t border-cmm-border/50 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => onDismiss(item)}
          className="text-[11px] text-cmm-muted transition hover:text-cmm-text"
        >
          Não quero este
        </button>
      </div>
    </article>
  );
}

export function BemAvaliadosSection({
  autenticado,
  embutido = false,
}: SectionProps) {
  const shell = embutido
    ? "space-y-3"
    : `${PAGE_SHELL} space-y-3 pb-2 pt-6`;
  const shellVazio = embutido ? "" : `${PAGE_SHELL} pb-2 pt-6`;
  const [lista, setLista] = useState<ListaReco | null>(null);
  const [itens, setItens] = useState<ItemReco[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [dismissItem, setDismissItem] = useState<ItemReco | null>(null);
  const [jaOuviSlug, setJaOuviSlug] = useState<string | null>(null);
  const [ultimoDismiss, setUltimoDismiss] = useState<ItemReco | null>(null);
  const { toast } = useToast();
  const router = useRouter();

  const carregar = useCallback(async () => {
    if (!autenticado) {
      setLista(null);
      setItens([]);
      return;
    }
    setCarregando(true);
    try {
      const res = await fetch("/api/reco", { cache: "no-store" });
      if (!res.ok) {
        setLista(null);
        setItens([]);
        return;
      }
      const data = (await res.json()) as ListaReco;
      setLista(data);
      setItens(data.itens ?? []);
    } catch {
      setLista(null);
      setItens([]);
    } finally {
      setCarregando(false);
    }
  }, [autenticado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function desfazerDismiss(item: ItemReco) {
    try {
      const res = await fetch("/api/reco/sem-interesse", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ album_id: item.id }),
      });
      if (!res.ok) {
        toast("Não foi possível desfazer.", "erro");
        return;
      }
      setUltimoDismiss(null);
      toast("Álbum de volta na lista.");
      void carregar();
    } catch {
      toast("Falha de rede.", "erro");
    }
  }

  async function confirmarDismiss(motivo: Motivo) {
    if (!dismissItem) return;
    const item = dismissItem;
    setDismissItem(null);
    setItens((prev) => prev.filter((x) => x.slug !== item.slug));
    setUltimoDismiss(item);
    trackRecoDismiss({
      slug: item.slug,
      posicao: item.posicao,
      motivo,
    });
    try {
      const res = await fetch("/api/reco/sem-interesse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          album_id: item.id,
          motivo,
        }),
      });
      if (!res.ok) {
        toast("Não foi possível esconder o álbum.", "erro");
        setUltimoDismiss(null);
        void carregar();
        return;
      }
      if (motivo === "ja_ouvi") {
        setJaOuviSlug(item.slug);
      } else {
        toast("Álbum removido da lista.");
      }
    } catch {
      toast("Falha de rede.", "erro");
      setUltimoDismiss(null);
      void carregar();
    }
  }

  function sortearDaLista() {
    const pool = lista?.poolRandom ?? [];
    if (!pool.length) {
      toast("Não há álbuns para sortear.", "erro");
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    const meta =
      itens.find((i) => i.slug === pick.slug) ??
      lista?.itens.find((i) => i.slug === pick.slug);
    const temPod = meta?.nota_podcast != null;
    const faixa = faixaNotasUser(lista?.nNotasUser ?? 0);
    const { dispararGaExibida } = registrarRecoRandom(pick.slug, {
      posicao: pick.posicao,
      tem_nota_podcast: Boolean(temPod),
    });
    if (dispararGaExibida) {
      trackRecoExibida({
        slug: pick.slug,
        posicao: pick.posicao,
        origem: "random",
        tem_nota_podcast: Boolean(temPod),
        faixa_notas: faixa,
      });
    }
    marcarRecoClique(pick.slug, "random");
    trackRecoRandom({ slug: pick.slug, posicao: pick.posicao });
    trackRecoClicada({
      slug: pick.slug,
      posicao: pick.posicao,
      origem: "random",
      tem_nota_podcast: Boolean(temPod),
      faixa_notas: faixa,
    });
    router.push(`/album/${pick.slug}`);
  }

  if (!autenticado) return null;
  if (carregando && !lista) return null;
  if (lista && !lista.elegivel) return null;
  if (!itens.length && !jaOuviSlug && !ultimoDismiss) {
    if (lista?.elegivel) {
      return (
        <section className={shellVazio || undefined}>
          <h2 className="font-display text-2xl tracking-wide text-cmm-text">
            Bem avaliados pela galera
          </h2>
          <p className="mt-2 text-sm text-cmm-muted">
            Nada novo por aqui.
          </p>
        </section>
      );
    }
    return null;
  }

  return (
    <section className={shell}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl tracking-wide text-cmm-text sm:text-3xl">
            Bem avaliados pela galera
          </h2>
          <p className="mt-1 text-sm text-cmm-muted">
            Que você ainda não avaliou
          </p>
        </div>
        {lista && lista.poolRandom.length > 0 ? (
          <button
            type="button"
            onClick={sortearDaLista}
            className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-text transition hover:border-cmm-red hover:text-cmm-red"
          >
            Sortear um da lista
          </button>
        ) : null}
      </div>

      {jaOuviSlug ? (
        <div className="rounded-lg border border-cmm-border/80 bg-cmm-card/40 px-3 py-2 text-sm text-cmm-muted">
          Já ouviu?{" "}
          <Link
            href={`/album/${jaOuviSlug}`}
            className="text-cmm-red hover:underline"
            onClick={() => setJaOuviSlug(null)}
          >
            Que tal dar sua nota?
          </Link>
        </div>
      ) : null}

      {ultimoDismiss ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-cmm-border/80 bg-cmm-card/40 px-3 py-2 text-sm text-cmm-muted">
          <span>
            Removido: {ultimoDismiss.banda} — {ultimoDismiss.album}
          </span>
          <button
            type="button"
            className="text-cmm-red hover:underline"
            onClick={() => void desfazerDismiss(ultimoDismiss)}
          >
            Desfazer
          </button>
        </div>
      ) : null}

      <div
        className="flex gap-3 overflow-x-auto pb-2 pt-1"
        data-scroll-x=""
      >
        {itens.map((item) => (
          <RecoCard
            key={item.slug}
            item={item}
            nNotasUser={lista?.nNotasUser ?? 0}
            onDismiss={setDismissItem}
          />
        ))}
      </div>

      {dismissItem ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDismissItem(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dismiss-titulo"
            className="w-full max-w-sm rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <h3
              id="dismiss-titulo"
              className="font-display text-xl tracking-wide text-cmm-text"
            >
              Não quero este
            </h3>
            <p className="mt-1 text-sm text-cmm-muted">
              Motivo (opcional)
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {(
                [
                  ["ja_ouvi", "Já ouvi"],
                  ["nao_curto_estilo", "Não curto o estilo"],
                  ["outro", "Outro"],
                  ["nenhum", "Só esconder"],
                ] as const
              ).map(([valor, label]) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => void confirmarDismiss(valor)}
                  className="rounded border border-cmm-border px-3 py-2 text-left text-sm text-cmm-text transition hover:border-cmm-red"
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setDismissItem(null)}
              className="mt-3 w-full text-center text-sm text-cmm-muted hover:text-cmm-text"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
