"use client";

import { useEffect } from "react";
import {
  aplicarTemaNoDocumento,
  preferenciaAtual,
  temaEfetivo,
} from "@/lib/tema";

/** Mantém o tema alinhado ao aparelho quando a pessoa não escolheu claro/escuro. */
export function TemaRoot() {
  useEffect(() => {
    function sincronizar() {
      aplicarTemaNoDocumento(temaEfetivo(preferenciaAtual()));
    }
    sincronizar();
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener("change", sincronizar);
    window.addEventListener("cmm-tema", sincronizar);
    window.addEventListener("storage", sincronizar);
    return () => {
      mq.removeEventListener("change", sincronizar);
      window.removeEventListener("cmm-tema", sincronizar);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);

  return null;
}
