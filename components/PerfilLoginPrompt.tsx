"use client";

import { useRouter } from "next/navigation";
import { ContaLinksLegais } from "./ContaLinksLegais";
import { TemaConta } from "./TemaConta";
import { useAuthModal } from "./AuthProvider";

export function PerfilLoginPrompt() {
  const { openAuth } = useAuthModal();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-lg space-y-10 px-4 py-16">
      <div className="text-center">
        <h1 className="font-display text-4xl tracking-wide">Conta</h1>
        <p className="mt-3 text-sm text-cmm-muted">
          Entre para editar seu perfil e ver seus votos.
        </p>
        <button
          type="button"
          onClick={() =>
            openAuth({
              onSuccess: () => router.refresh(),
            })
          }
          className="mt-6 rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
        >
          Entrar
        </button>
      </div>
      <TemaConta />
      <ContaLinksLegais />
    </div>
  );
}
