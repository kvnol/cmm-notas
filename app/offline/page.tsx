"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const ATALHOS = [
  { href: "/", label: "Início" },
  { href: "/ranking", label: "Ranking" },
  { href: "/batalhas", label: "Batalhas" },
  { href: "/padrinhos", label: "Padrinhos" },
  { href: "/perfil", label: "Conta" },
] as const;

export default function OfflinePage() {
  const [online, setOnline] = useState(false);

  useEffect(() => {
    function sync() {
      setOnline(navigator.onLine);
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
      <p className="text-xs font-medium uppercase tracking-widest text-cmm-muted">
        Sem conexão
      </p>
      <h1 className="mt-2 font-display text-4xl tracking-wide text-cmm-text sm:text-5xl">
        Você está offline
      </h1>
      <p className="mt-3 text-sm text-cmm-muted">
        Páginas e dados já visitados podem abrir do cache. Votos entram na fila e
        sobem quando a rede voltar.
      </p>

      {online ? (
        <button
          type="button"
          onClick={() => window.location.assign("/")}
          className="mt-8 w-full max-w-xs rounded bg-cmm-red-solid px-4 py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover"
        >
          Conexão voltou — ir ao início
        </button>
      ) : (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 w-full max-w-xs rounded border border-cmm-border px-4 py-2.5 text-sm text-cmm-text transition hover:border-cmm-red"
        >
          Tentar de novo
        </button>
      )}

      <nav aria-label="Atalhos" className="mt-10 w-full max-w-xs">
        <p className="mb-3 text-xs text-cmm-muted">Abrir do cache</p>
        <ul className="divide-y divide-cmm-border overflow-hidden rounded-lg border border-cmm-border text-left">
          {ATALHOS.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                className="flex items-center justify-between px-4 py-3 text-sm text-cmm-text transition hover:bg-cmm-card hover:text-cmm-red"
              >
                {a.label}
                <span aria-hidden className="text-cmm-muted">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
