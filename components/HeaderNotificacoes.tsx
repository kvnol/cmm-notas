"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Notificacao } from "@/lib/notificacoes";

const MQ_COMPACTA = "(max-width: 559px)";

function PainelNotificacoes({
  itens,
  naoLidas,
  compacta,
  onFechar,
  onMarcar,
}: {
  itens: Notificacao[];
  naoLidas: number;
  compacta: boolean;
  onFechar: () => void;
  onMarcar: (id?: string, todas?: boolean) => void;
}) {
  return (
    <div
      className={
        compacta
          ? "fixed inset-0 z-[70] flex flex-col overflow-hidden bg-cmm-card"
          : "absolute right-0 z-50 mt-2 flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card shadow-red-glow"
      }
      role="dialog"
      aria-label="Lista de notificações"
      aria-modal={compacta ? true : undefined}
    >
      <div
        className={`flex shrink-0 items-center justify-between gap-2 border-b border-cmm-border ${
          compacta ? "px-4 py-3" : "px-3 py-2"
        }`}
      >
        <p className="text-sm font-medium">Notificações</p>
        <div className="flex items-center gap-3">
          {naoLidas > 0 && (
            <button
              type="button"
              onClick={() => onMarcar(undefined, true)}
              className="text-xs text-cmm-muted hover:text-cmm-red"
            >
              Marcar todas como lidas
            </button>
          )}
          {compacta && (
            <button
              type="button"
              onClick={onFechar}
              className="text-sm text-cmm-muted hover:text-cmm-red"
              aria-label="Fechar notificações"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
      {itens.length === 0 ? (
        <p
          className={`px-3 py-6 text-center text-sm text-cmm-muted ${
            compacta ? "flex-1 px-4" : ""
          }`}
        >
          Nada por aqui ainda.
        </p>
      ) : (
        <ul
          className={`overflow-y-auto overscroll-contain ${
            compacta ? "min-h-0 flex-1" : "max-h-80"
          }`}
        >
          {itens.map((n) => (
            <li key={n.id} className={n.lida ? "" : "bg-cmm-bg/80"}>
              <Link
                href={n.href}
                onClick={() => {
                  onFechar();
                  if (!n.lida) onMarcar(n.id);
                }}
                className={`block text-sm hover:bg-cmm-bg ${
                  compacta ? "px-4 py-3" : "px-3 py-2.5"
                }`}
              >
                <p className="break-words text-cmm-text">{n.texto}</p>
                <time
                  className="mt-0.5 block text-[11px] text-cmm-muted"
                  dateTime={n.criado_em}
                >
                  {new Date(n.criado_em).toLocaleString("pt-BR")}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HeaderNotificacoes() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Notificacao[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [compacta, setCompacta] = useState(false);
  const [montado, setMontado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const painelCompacto = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/me/notificacoes", { cache: "no-store" });
      if (res.status === 401) {
        setItens([]);
        setNaoLidas(0);
        return;
      }
      const data = await res.json();
      if (!res.ok) return;
      setItens(data.notificacoes ?? []);
      setNaoLidas(Number(data.nao_lidas ?? 0));
    } catch {
      /* silencioso: o sino não deve quebrar o header */
    }
  }, []);

  useEffect(() => {
    setMontado(true);
    const mq = window.matchMedia(MQ_COMPACTA);
    setCompacta(mq.matches);
    function onChange() {
      setCompacta(mq.matches);
    }
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar, pathname]);

  useEffect(() => {
    const id = window.setInterval(() => void carregar(), 60_000);
    return () => window.clearInterval(id);
  }, [carregar]);

  useEffect(() => {
    if (!aberto) return;

    function fora(e: MouseEvent) {
      const alvo = e.target as Node;
      if (caixa.current?.contains(alvo)) return;
      if (painelCompacto.current?.contains(alvo)) return;
      setAberto(false);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }

    document.addEventListener("mousedown", fora);
    window.addEventListener("keydown", onKey);

    const anterior = document.body.style.overflow;
    if (compacta) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("mousedown", fora);
      window.removeEventListener("keydown", onKey);
    };
  }, [aberto, compacta]);

  async function marcar(id?: string, todas = false) {
    try {
      await fetch("/api/me/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(todas ? { todas: true } : { id }),
      });
      await carregar();
    } catch {
      /* ignore */
    }
  }

  const badge =
    naoLidas > 9 ? "9+" : naoLidas > 0 ? String(naoLidas) : null;

  const painel = (
    <PainelNotificacoes
      itens={itens}
      naoLidas={naoLidas}
      compacta={compacta}
      onFechar={() => setAberto(false)}
      onMarcar={(id, todas) => void marcar(id, todas)}
    />
  );

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded border border-cmm-border text-cmm-text transition hover:border-cmm-red"
        aria-label={
          naoLidas
            ? `Notificações, ${naoLidas} não lidas`
            : "Notificações"
        }
        aria-haspopup="true"
        aria-expanded={aberto}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9"
          />
        </svg>
        {badge && (
          <span className="absolute -right-1 -top-1 min-w-[1.1rem] rounded-full bg-cmm-red px-1 text-center text-[10px] font-medium leading-4 text-white">
            {badge}
          </span>
        )}
      </button>
      {aberto &&
        !compacta &&
        painel}
      {aberto &&
        compacta &&
        montado &&
        createPortal(
          <div ref={painelCompacto}>{painel}</div>,
          document.body
        )}
    </div>
  );
}
