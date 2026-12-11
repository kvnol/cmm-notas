"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Status = {
  autenticado?: boolean;
  disponivel?: boolean;
  tem_senha?: boolean;
  totp_ativo?: boolean;
  pendente?: boolean;
};

export function AvisoSeguranca() {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status | null>(null);
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    try {
      setOculto(sessionStorage.getItem("cmm_aviso_seguranca") === "1");
    } catch {
      setOculto(false);
    }

    let cancelado = false;
    async function carregar() {
      try {
        const res = await fetch("/api/me/seguranca", { cache: "no-store" });
        const data = (await res.json()) as Status;
        if (!cancelado) setStatus(data);
      } catch {
        if (!cancelado) setStatus(null);
      }
    }
    void carregar();

    function atualizar() {
      void carregar();
    }
    window.addEventListener("cmm-seguranca", atualizar);
    return () => {
      cancelado = true;
      window.removeEventListener("cmm-seguranca", atualizar);
    };
  }, [pathname]);

  if (
    oculto ||
    !status?.autenticado ||
    !status.disponivel ||
    !status.pendente
  ) {
    return null;
  }

  const faltando = [
    !status.tem_senha ? "cadastrar uma senha e um e-mail" : null,
    !status.totp_ativo ? "ativar o Google Authenticator" : null,
  ].filter(Boolean);

  return (
    <div
      role="status"
      className="border-b border-cmm-red/40 bg-cmm-red/15 px-4 py-2.5 text-sm text-cmm-text"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p>
          Conclua as etapas de segurança: {faltando.join(" e ")}.
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/seguranca"
            className="font-medium text-cmm-red hover:text-cmm-red-hover"
          >
            Concluir segurança
          </Link>
          <button
            type="button"
            className="text-cmm-muted hover:text-cmm-text"
            aria-label="Dispensar aviso de segurança"
            onClick={() => {
              try {
                sessionStorage.setItem("cmm_aviso_seguranca", "1");
              } catch {
                /* ignore */
              }
              setOculto(true);
            }}
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
