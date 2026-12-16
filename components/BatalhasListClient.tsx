"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { nomeRodada } from "@/lib/batalhas";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { PAGE_SHELL } from "@/lib/page-shell";
import { useAuthModal } from "./AuthProvider";
import { BatalhasListSkeleton } from "./Skeleton";
import { useToast } from "./Toast";

type BatalhaLista = {
  id: string;
  slug: string;
  titulo: string;
  status: "ativa" | "encerrada";
  rodada_atual: number;
  encerramento_em: string;
  criado_em: string;
  criador_id: string;
  criador_nome: string;
};

type Props = { autenticado: boolean };

function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BatalhasListClient({ autenticado }: Props) {
  const [batalhas, setBatalhas] = useState<BatalhaLista[]>([]);
  const [temAtiva, setTemAtiva] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch("/api/batalhas", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao carregar batalhas.", "erro");
        return;
      }
      setBatalhas(data.batalhas ?? []);
      setTemAtiva(Boolean(data.tem_ativa));
    } catch {
      toast("Falha de rede ao carregar batalhas.", "erro");
    } finally {
      setCarregando(false);
    }
  }, [toast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function criar() {
    if (!autenticado) {
      openAuth({ onSuccess: () => { window.location.href = "/batalhas/nova"; } });
      return;
    }
    window.location.href = "/batalhas/nova";
  }

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
            Batalhas
          </h1>
          <p className="mt-1 text-sm text-cmm-muted">
            24 itens · quartas · semi · final (3 → 1 campeão).
          </p>
        </div>
        <button
          type="button"
          onClick={criar}
          disabled={temAtiva}
          title={
            temAtiva
              ? "Já existe uma batalha ativa"
              : "Criar nova batalha"
          }
          className="rounded bg-cmm-red px-4 py-2 text-sm font-medium text-white transition hover:bg-cmm-red-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          Nova batalha
        </button>
      </div>

      {temAtiva && (
        <p className="mt-3 text-xs text-cmm-muted">
          Só uma batalha por vez. Aguarde o encerramento para abrir outra.
        </p>
      )}

      <div className="mt-8 space-y-3">
        {carregando && <BatalhasListSkeleton />}
        {!carregando && batalhas.length === 0 && (
          <p className="rounded-lg border border-dashed border-cmm-border p-6 text-sm text-cmm-muted">
            Ainda não há batalhas. Seja o primeiro a criar uma.
          </p>
        )}
        {batalhas.map((b) => (
          <div
            key={b.id}
            className="rounded-lg border border-cmm-border bg-cmm-card p-4 transition hover:border-cmm-red"
          >
            <Link href={`/batalhas/${b.slug}`} className="block">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display text-2xl tracking-wide text-cmm-text">
                  {b.titulo}
                </h2>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    b.status === "ativa"
                      ? "bg-cmm-red/20 text-cmm-red"
                      : "bg-cmm-border/40 text-cmm-muted"
                  }`}
                >
                  {b.status === "ativa" ? "Ativa" : "Encerrada"}
                </span>
              </div>
              <p className="mt-2 text-sm text-cmm-muted">
                {b.status === "ativa"
                  ? `${nomeRodada(b.rodada_atual)} · encerra ${formatarData(b.encerramento_em)}`
                  : `Encerrada · ${formatarData(b.encerramento_em)}`}
              </p>
            </Link>
            <p className="mt-1 text-xs text-cmm-muted">
              Por{" "}
              {b.criador_id ? (
                <Link
                  href={perfilHref(b.criador_id)}
                  className="transition hover:text-cmm-red"
                >
                  {b.criador_nome}
                </Link>
              ) : (
                b.criador_nome
              )}{" "}
              · {formatarData(b.criado_em)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
