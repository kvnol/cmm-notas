"use client";

import {
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

const SAIDA_MS = 220;
const ENTRADA_MS = 320;

let overlaysAbertos = 0;

function marcarOverlay(delta: number) {
  overlaysAbertos = Math.max(0, overlaysAbertos + delta);
  document.documentElement.classList.toggle(
    "cmm-overlay-aberto",
    overlaysAbertos > 0
  );
}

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

function sheetMobile() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches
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
  const [animando, setAnimando] = useState(
    () => aberto && !prefereMenosMovimento() && sheetMobile()
  );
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
      setAnimando(!prefereMenosMovimento() && sheetMobile());
      return;
    }
    if (!montado) return;
    if (prefereMenosMovimento()) {
      setMontado(false);
      setSaindo(false);
      setAnimando(false);
      return;
    }
    setSaindo(true);
    setAnimando(sheetMobile());
    const t = window.setTimeout(() => {
      setMontado(false);
      setSaindo(false);
      setAnimando(false);
    }, SAIDA_MS);
    return () => window.clearTimeout(t);
  }, [aberto, montado]);

  useEffect(() => {
    if (!animando || saindo) return;
    const t = window.setTimeout(() => setAnimando(false), ENTRADA_MS);
    return () => window.clearTimeout(t);
  }, [animando, saindo]);

  useEffect(() => {
    if (!montado) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }
    window.addEventListener("keydown", onKey);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    marcarOverlay(1);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = anterior;
      marcarOverlay(-1);
    };
  }, [montado]);

  if (!portalPronto || !montado) return null;

  function cliqueOverlay(e: MouseEvent<HTMLDivElement>) {
    if (!fecharNoOverlay) return;
    if (e.target === e.currentTarget) onCloseRef.current();
  }

  function fimAnimacao(e: AnimationEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    if (saindo) return;
    setAnimando(false);
  }

  return createPortal(
    <div
      className={`cmm-modal-root${saindo ? " cmm-modal-saindo" : ""}${
        animando ? " cmm-modal-animando" : ""
      }`}
      role="presentation"
      onClick={cliqueOverlay}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={label}
        className={`cmm-modal-panel ${className}`.trim()}
        onAnimationEnd={fimAnimacao}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
