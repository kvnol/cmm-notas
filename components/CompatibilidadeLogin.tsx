"use client";

import { useRouter } from "next/navigation";
import { useAuthModal } from "./AuthProvider";

export function CompatibilidadeLogin() {
  const { openAuth } = useAuthModal();
  const router = useRouter();

  return (
    <section className="mt-6 rounded-lg border border-cmm-border bg-cmm-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
        Compatibilidade
      </p>
      <p className="mt-1 text-sm text-cmm-muted">
        Entre para ver a compatibilidade musical com este padrinho.
      </p>
      <button
        type="button"
        onClick={() => openAuth({ onSuccess: () => router.refresh() })}
        className="mt-3 rounded bg-cmm-red px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cmm-red-hover"
      >
        Entrar
      </button>
    </section>
  );
}
