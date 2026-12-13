"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Notificacao } from "@/lib/notificacoes";

const MQ_COMPACTA = "(max-width: 559px)";

export function HeaderNotificacoes() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Notificacao[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);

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
    void carregar();
  }, [carregar, pathname]);

  useEffect(() => {
    const id = window.setInterval(() => void carregar(), 60_000);
    return () => window.clearInterval(id);
  }, [carregar]);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  useEffect(() => {
    if (!aberto) return;

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", onKey);

    const mq = window.matchMedia(MQ_COMPACTA);
    const anterior = document.body.style.overflow;
    if (mq.matches) {
      document.body.style.overflow = "hidden";
    }

    function onResize() {
      document.body.style.overflow = mq.matches && aberto ? "hidden" : anterior;
    }
    mq.addEventListener("change", onResize);

    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onResize);
    };
  }, [aberto]);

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
      {aberto && (
        <div
          className="z-50 flex flex-col overflow-hidden border border-cmm-border bg-cmm-card shadow-red-glow max-[559px]:fixed max-[559px]:inset-0 max-[559px]:rounded-none max-[559px]:border-0 min-[560px]:absolute min-[560px]:right-0 min-[560px]:mt-2 min-[560px]:w-[min(22rem,calc(100vw-2rem))] min-[560px]:rounded-lg"
          role="dialog"
          aria-label="Lista de notificações"
          aria-modal="true"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-cmm-border px-3 py-2 max-[559px]:px-4 max-[559px]:py-3">
            <p className="text-sm font-medium">Notificações</p>
            <div className="flex items-center gap-3">
              {naoLidas > 0 && (
                <button
                  type="button"
                  onClick={() => void marcar(undefined, true)}
                  className="text-xs text-cmm-muted hover:text-cmm-red"
                >
                  Marcar todas como lidas
                </button>
              )}
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="text-sm text-cmm-muted hover:text-cmm-red min-[560px]:hidden"
                aria-label="Fechar notificações"
              >
                Fechar
              </button>
            </div>
          </div>
          {itens.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-cmm-muted max-[559px]:flex-1 max-[559px]:px-4">
              Nada por aqui ainda.
            </p>
          ) : (
            <ul className="overflow-y-auto overscroll-contain min-[560px]:max-h-80 max-[559px]:min-h-0 max-[559px]:flex-1">
              {itens.map((n) => (
                <li key={n.id} className={n.lida ? "" : "bg-cmm-bg/80"}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      setAberto(false);
                      if (!n.lida) void marcar(n.id);
                    }}
                    className="block px-3 py-2.5 text-sm hover:bg-cmm-bg max-[559px]:px-4 max-[559px]:py-3"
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
      )}
    </div>
  );
}
