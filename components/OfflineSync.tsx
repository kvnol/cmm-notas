"use client";

import { useEffect, useState } from "react";
import { trackOfflineSynced } from "@/lib/analytics";
import {
  EVENTO_FILA,
  contarFila,
  pedirBackgroundSync,
  sincronizarFila,
} from "@/lib/offline-fila";
import { useToast } from "./Toast";

export function OfflineSync() {
  const { toast } = useToast();
  const [pendentes, setPendentes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let ativo = true;
    setOnline(navigator.onLine);

    void contarFila()
      .then((n) => {
        if (ativo) setPendentes(n);
      })
      .catch(() => undefined);

    function onFila(e: Event) {
      const detail = (e as CustomEvent<{ pendentes?: number }>).detail;
      if (typeof detail?.pendentes === "number") {
        setPendentes(detail.pendentes);
      } else {
        void contarFila().then((n) => {
          if (ativo) setPendentes(n);
        });
      }
    }

    async function flush(motivo: "online" | "focus" | "manual") {
      if (!navigator.onLine) return;
      const n = await contarFila().catch(() => 0);
      if (!n) return;
      setSincronizando(true);
      try {
        const r = await sincronizarFila();
        if (r.publicados > 0) {
          trackOfflineSynced(r.publicados);
          toast(
            r.publicados === 1
              ? "1 ação offline publicada."
              : `${r.publicados} ações offline publicadas.`
          );
          window.dispatchEvent(new CustomEvent("cmm-offline-synced"));
        }
        if (r.falhas > 0 && motivo !== "focus") {
          toast(
            r.falhas === 1
              ? "1 ação offline não pôde ser publicada."
              : `${r.falhas} ações offline não puderam ser publicadas.`,
            "erro"
          );
        }
      } finally {
        if (ativo) setSincronizando(false);
      }
    }

    function onOnline() {
      setOnline(true);
      void flush("online");
    }
    function onOffline() {
      setOnline(false);
    }
    function onFocus() {
      void flush("focus");
    }
    function onSwMessage(event: MessageEvent) {
      if (event.data?.type === "cmm-sync-fila") {
        void flush("online");
      }
    }

    window.addEventListener(EVENTO_FILA, onFila);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onFocus);
    navigator.serviceWorker?.addEventListener("message", onSwMessage);

    void pedirBackgroundSync();
    if (navigator.onLine) void flush("online");

    return () => {
      ativo = false;
      window.removeEventListener(EVENTO_FILA, onFila);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", onFocus);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, [toast]);

  if (pendentes <= 0) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-700/40 bg-amber-950/40 px-4 py-2 text-sm text-cmm-text"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p>
          {sincronizando
            ? "Publicando ações guardadas offline…"
            : pendentes === 1
              ? "1 ação aguardando conexão para publicar."
              : `${pendentes} ações aguardando conexão para publicar.`}
        </p>
        {online && !sincronizando && (
          <button
            type="button"
            className="font-medium text-amber-200 hover:text-white"
            onClick={() => {
              setSincronizando(true);
              void sincronizarFila()
                .then((r) => {
                  if (r.publicados > 0) {
                    trackOfflineSynced(r.publicados);
                    toast(
                      r.publicados === 1
                        ? "1 ação offline publicada."
                        : `${r.publicados} ações offline publicadas.`
                    );
                    window.dispatchEvent(
                      new CustomEvent("cmm-offline-synced")
                    );
                  }
                })
                .finally(() => setSincronizando(false));
            }}
          >
            Publicar agora
          </button>
        )}
      </div>
    </div>
  );
}
