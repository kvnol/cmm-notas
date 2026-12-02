"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthModal } from "@/components/AuthProvider";

/** Mantém /entrar como atalho: abre o modal e volta ao catálogo. */
export default function EntrarPage() {
  const { openAuth } = useAuthModal();
  const router = useRouter();

  useEffect(() => {
    openAuth({
      onSuccess: () => router.replace("/"),
    });
    router.replace("/");
  }, [openAuth, router]);

  return (
    <main className="flex min-h-dvh items-center justify-center text-sm text-cmm-muted">
      Abrindo login…
    </main>
  );
}
