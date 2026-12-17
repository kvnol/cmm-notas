"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ROTULO_CAMPO_COMPLETUDE,
  type CompletudePerfil,
} from "@/lib/perfil-completude";
import { PAGE_SHELL } from "@/lib/page-shell";

const KEY_DISMISS = "cmm_perfil_completude_dismiss_v1";

type Props = {
  completude: CompletudePerfil;
};

/** Faixa na home: perfil incompleto, dispensável até o % mudar. */
export function PerfilCompletudeAviso({ completude }: Props) {
  const [oculto, setOculto] = useState(true);

  useEffect(() => {
    if (completude.completo) {
      setOculto(true);
      return;
    }
    try {
      const raw = localStorage.getItem(KEY_DISMISS);
      if (!raw) {
        setOculto(false);
        return;
      }
      const pct = Number(raw);
      // Reaparece se o % mudou (subiu ou desceu)
      setOculto(Number.isFinite(pct) && pct === completude.percentual);
    } catch {
      setOculto(false);
    }
  }, [completude.completo, completude.percentual]);

  if (completude.completo || oculto) return null;

  const faltam = completude.faltando
    .slice(0, 3)
    .map((c) => ROTULO_CAMPO_COMPLETUDE[c])
    .join(", ");
  const mais =
    completude.faltando.length > 3
      ? ` e mais ${completude.faltando.length - 3}`
      : "";

  function dispensar() {
    try {
      localStorage.setItem(KEY_DISMISS, String(completude.percentual));
    } catch {
      /* */
    }
    setOculto(true);
  }

  return (
    <section className={`${PAGE_SHELL} pt-5`}>
      <div className="rounded-lg border border-cmm-border/80 bg-cmm-card/50 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-cmm-text">
              Seu perfil está{" "}
              <span className="font-medium text-cmm-red">
                {completude.percentual}%
              </span>{" "}
              preenchido. Complete o cadastro do seu perfil.
            </p>
            {faltam ? (
              <p className="mt-1 text-xs text-cmm-muted">
                Falta: {faltam}
                {mais}.
              </p>
            ) : null}
            <div
              className="mt-2.5 h-1.5 max-w-xs overflow-hidden rounded-full bg-cmm-border"
              role="progressbar"
              aria-valuenow={completude.percentual}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Perfil ${completude.percentual}% preenchido`}
            >
              <div
                className="h-full rounded-full bg-cmm-red transition-[width]"
                style={{ width: `${completude.percentual}%` }}
              />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/perfil"
              className="rounded bg-cmm-red px-3 py-1.5 text-sm text-white hover:bg-cmm-red-hover"
            >
              Completar perfil
            </Link>
            <button
              type="button"
              onClick={dispensar}
              className="text-xs text-cmm-muted hover:text-cmm-text"
              aria-label="Dispensar aviso de perfil"
            >
              Agora não
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
