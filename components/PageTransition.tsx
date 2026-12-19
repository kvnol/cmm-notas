"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Fade/slide curto ao trocar de rota — cara de app sem lib extra.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    el.classList.remove("cmm-page-enter");
    // force reflow
    void el.offsetWidth;
    el.classList.add("cmm-page-enter");
    const limpar = () => el.classList.remove("cmm-page-enter");
    el.addEventListener("animationend", limpar, { once: true });
    return () => el.removeEventListener("animationend", limpar);
  }, [pathname]);

  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {children}
    </div>
  );
}
