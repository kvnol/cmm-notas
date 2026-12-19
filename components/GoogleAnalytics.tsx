"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { Suspense, useEffect, useState } from "react";
import {
  ANALYTICS_CONSENT_EVENT,
  analyticsConsentido,
  avisarGtagPronto,
  gaMeasurementId,
  trackPageView,
} from "@/lib/analytics";

/** Atrasa o gtag até idle / interação / ~4s — libera LCP do ~180 KB do GTM. */
const ATRASO_MS = 4000;

function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const id = gaMeasurementId();
    if (!id) return;
    const qs = searchParams?.toString();
    const path = qs ? `${pathname}?${qs}` : pathname || "/";
    trackPageView(path);
  }, [pathname, searchParams]);

  return null;
}

export function GoogleAnalytics() {
  const id = gaMeasurementId();
  const [carregar, setCarregar] = useState(false);
  const [consentiu, setConsentiu] = useState(false);

  useEffect(() => {
    const atualizar = () => setConsentiu(analyticsConsentido());
    atualizar();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, atualizar);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, atualizar);
  }, []);

  useEffect(() => {
    if (!id || !consentiu) return;
    let feito = false;
    const dispara = () => {
      if (feito) return;
      feito = true;
      setCarregar(true);
      cleanup();
    };
    const onInteract = () => dispara();
    const t = window.setTimeout(dispara, ATRASO_MS);
    let idleId: number | undefined;
    const ric = window.requestIdleCallback;
    if (typeof ric === "function") {
      idleId = ric(() => dispara(), { timeout: ATRASO_MS });
    }
    window.addEventListener("pointerdown", onInteract, {
      once: true,
      passive: true,
    });
    window.addEventListener("keydown", onInteract, { once: true });
    window.addEventListener("scroll", onInteract, {
      once: true,
      passive: true,
    });

    function cleanup() {
      window.clearTimeout(t);
      if (idleId != null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
      window.removeEventListener("scroll", onInteract);
    }

    return cleanup;
  }, [id, consentiu]);

  if (!id || !consentiu) return null;

  return (
    <>
      {carregar ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
            strategy="lazyOnload"
            onReady={() => avisarGtagPronto()}
          />
          <Script id="ga4-init" strategy="lazyOnload">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${id}', {
                send_page_view: false,
                anonymize_ip: true
              });
            `}
          </Script>
        </>
      ) : null}
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
    </>
  );
}
