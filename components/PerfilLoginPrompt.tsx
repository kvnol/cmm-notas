"use client";

import { useRouter } from "next/navigation";
import { useAuthModal } from "./AuthProvider";

export function PerfilLoginPrompt() {
  const { openAuth } = useAuthModal();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-4xl tracking-wide">Perfil</h1>
      <p className="mt-3 text-sm text-cmm-muted">
        Entre como padrinho para cadastrar foto, redes sociais e seus tops.
      </p>
      <button
        type="button"
        onClick={() =>
          openAuth({
            onSuccess: () => router.refresh(),
          })
        }
        className="mt-6 rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
      >
        Entrar
      </button>
    </div>
  );
}
