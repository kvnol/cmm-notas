"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  definirAnalyticsConsentimento,
  gaMeasurementId,
  lerAnalyticsConsentimento,
} from "@/lib/analytics";

export function ConsentAnalytics() {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!gaMeasurementId()) return;
    setAberto(lerAnalyticsConsentimento() == null);
  }, []);

  if (!aberto) return null;

  function escolher(valor: "granted" | "denied") {
    definirAnalyticsConsentimento(valor);
    setAberto(false);
  }

  return (
    <div
      role="dialog"
      aria-labelledby="consent-analytics-titulo"
      className="fixed inset-x-0 bottom-[var(--cmm-tabbar-h,0px)] z-[45] border-t border-cmm-border bg-cmm-card/95 p-4 backdrop-blur md:bottom-4 md:left-4 md:right-auto md:max-w-md md:rounded-lg md:border"
    >
      <p id="consent-analytics-titulo" className="text-sm text-cmm-text">
        Cookies de medição
      </p>
      <p className="mt-1 text-xs leading-relaxed text-cmm-muted">
        O Google Analytics só carrega se você aceitar. Não enviamos telefone,
        e-mail nem senha. Veja a{" "}
        <Link href="/privacidade" className="text-cmm-red hover:text-cmm-red-hover">
          política de privacidade
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => escolher("granted")}
          className="rounded bg-cmm-red-solid px-3 py-1.5 text-xs font-medium text-white hover:bg-cmm-red-hover"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => escolher("denied")}
          className="rounded border border-cmm-border px-3 py-1.5 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
