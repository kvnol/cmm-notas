"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

const SAIDA_MS = 220;

type Props = {
  aberto: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
  label?: string;
  className?: string;
  fecharNoOverlay?: boolean;
};

function prefereMenosMovimento() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function Modal({
  aberto,
  onClose,
  children,
  labelledBy,
  label,
  className = "",
  fecharNoOverlay = true,
}: Props) {
  const [montado, setMontado] = useState(aberto);
  const [saindo, setSaindo] = useState(false);
  const [portalPronto, setPortalPronto] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setPortalPronto(true);
  }, []);

  useEffect(() => {
    if (aberto) {
      setMontado(true);
      setSaindo(false);
      return;
    }
    if (!montado) return;
    if (prefereMenosMovimento()) {
      setMontado(false);
      setSaindo(false);
      return;
    }
    setSaindo(true);
    const t = window.setTimeout(() => {
      setMontado(false);
      setSaindo(false);
    }, SAIDA_MS);
    return () => window.clearTimeout(t);
  }, [aberto, montado]);

  useEffect(() => {
    if (!montado) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }
    window.addEventListener("keydown", onKey);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = anterior;
    };
  }, [montado]);

  if (!portalPronto || !montado) return null;

  function cliqueOverlay(e: MouseEvent<HTMLDivElement>) {
    if (!fecharNoOverlay) return;
    if (e.target === e.currentTarget) onCloseRef.current();
  }

  return createPortal(
    <div
      className={`cmm-modal-root${saindo ? " cmm-modal-saindo" : ""}`}
      role="presentation"
      onClick={cliqueOverlay}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={label}
        className={`cmm-modal-panel ${className}`.trim()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
