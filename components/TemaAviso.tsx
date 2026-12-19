"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deveMostrarAvisoTema, marcarAvisoTema } from "@/lib/tema";

/** Única notificação no primeiro acesso: o tema pode ser mudado na Conta. */
export function TemaAviso() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    if (!deveMostrarAvisoTema()) return;
    marcarAvisoTema();
    setVisivel(true);
  }, []);

  if (!visivel) return null;

  return (
    <div
      role="status"
      className="border-b border-cmm-border bg-cmm-card px-4 py-2.5 text-sm text-cmm-text"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p>
          O tema segue o do aparelho. Você pode mudar o tema claro ou escuro na{" "}
          <Link
            href="/perfil"
            className="font-medium text-cmm-red hover:text-cmm-red-hover"
          >
            sua conta
          </Link>
          .
        </p>
        <button
          type="button"
          className="text-cmm-muted hover:text-cmm-text"
          aria-label="Dispensar aviso de tema"
          onClick={() => setVisivel(false)}
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
