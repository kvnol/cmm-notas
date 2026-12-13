"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Notificacao } from "@/lib/notificacoes";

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
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-cmm-border bg-cmm-card shadow-red-glow"
          role="dialog"
          aria-label="Lista de notificações"
        >
          <div className="flex items-center justify-between gap-2 border-b border-cmm-border px-3 py-2">
            <p className="text-sm font-medium">Notificações</p>
            {naoLidas > 0 && (
              <button
                type="button"
                onClick={() => void marcar(undefined, true)}
                className="text-xs text-cmm-muted hover:text-cmm-red"
              >
                Marcar todas como lidas
              </button>
            )}
          </div>
          {itens.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-cmm-muted">
              Nada por aqui ainda.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {itens.map((n) => (
                <li key={n.id} className={n.lida ? "" : "bg-cmm-bg/80"}>
                  <Link
                    href={n.href}
                    onClick={() => {
                      setAberto(false);
                      if (!n.lida) void marcar(n.id);
                    }}
                    className="block px-3 py-2.5 text-sm hover:bg-cmm-bg"
                  >
                    <p className="text-cmm-text">{n.texto}</p>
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