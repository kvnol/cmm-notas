"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { trackModoRandom } from "@/lib/analytics";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

function slugDoAlbum(pathname: string | null): string | null {
  if (!pathname?.startsWith("/album/")) return null;
  const slug = pathname.slice("/album/".length).split("/")[0]?.trim();
  return slug ? decodeURIComponent(slug) : null;
}

export function ModoRandom() {
  const pathname = usePathname();
  const router = useRouter();
  const { openAuth } = useAuthModal();
  const { toast } = useToast();
  const [sorteando, setSorteando] = useState(false);

  if (pathname?.startsWith("/admin")) return null;

  async function sortear() {
    setSorteando(true);
    try {
      const atual = slugDoAlbum(pathname);
      const qs = atual ? `?exceto=${encodeURIComponent(atual)}` : "";
      const res = await fetch(`/api/albuns/aleatorio${qs}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        openAuth({
          onSuccess: () => {
            void sortear();
          },
        });
        return;
      }

      if (!res.ok || typeof data.slug !== "string") {
        toast(data.erro ?? "Não foi possível sortear um álbum.", "erro");
        return;
      }

      trackModoRandom(data.slug);
      toast(`Sorteado: ${data.banda} — ${data.album}`);
      router.push(`/album/${data.slug}`);
    } catch {
      toast("Falha de rede ao sortear um álbum.", "erro");
    } finally {
      setSorteando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void sortear()}
      disabled={sorteando}
      aria-label="Modo random: sortear um álbum que você ainda não avaliou"
      title="Modo random"
      className="fixed bottom-[calc(1rem+var(--cmm-tabbar-h,0px)+var(--cmm-a2hs-h,0px)+var(--cmm-player-h,0px)+var(--cmm-safe-dock,0px))] right-[max(1rem,env(safe-area-inset-right,0px))] z-30 flex h-14 items-center gap-2 rounded-full bg-cmm-red-solid px-4 text-sm font-medium text-white shadow-red-glow transition hover:bg-cmm-red-hover disabled:opacity-60 sm:bottom-[calc(1.5rem+var(--cmm-a2hs-h,0px)+var(--cmm-player-h,0px)+var(--cmm-safe-dock,0px))] sm:right-[max(1.5rem,env(safe-area-inset-right,0px))]"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 3h5v5" />
        <path d="M4 20 21 3" />
        <path d="M21 16v5h-5" />
        <path d="M15 15l6 6" />
        <path d="M4 4l5 5" />
      </svg>
      <span>{sorteando ? "Sorteando…" : "Random"}</span>
    </button>
  );
}
