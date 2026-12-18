"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PadrinhoResumo } from "@/lib/padrinhos-perfil-shared";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { PAGE_SHELL } from "@/lib/page-shell";
import { PadrinhoAvatar } from "./PadrinhoAvatar";

type Props = {
  padrinhos: PadrinhoResumo[];
};

export function PadrinhosListaClient({ padrinhos }: Props) {
  const [busca, setBusca] = useState("");
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return padrinhos;
    return padrinhos.filter((p) => p.nome.toLowerCase().includes(q));
  }, [busca, padrinhos]);

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
        Padrinhos
      </h1>
      <p className="mt-2 text-sm text-cmm-muted">
        {padrinhos.length}{" "}
        {padrinhos.length === 1 ? "padrinho cadastrado" : "padrinhos cadastrados"}
      </p>
      <label className="mt-4 block max-w-sm text-xs text-cmm-muted">
        Buscar
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Nome do padrinho"
          className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
        />
      </label>

      {filtrados.length === 0 ? (
        <p className="mt-8 text-sm text-cmm-muted">Nenhum padrinho encontrado.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtrados.map((p) => (
            <li key={p.id}>
              <Link
                href={perfilHref(p.id, p.nickname)}
                className="flex h-full flex-col items-center gap-2 rounded-lg border border-cmm-border bg-cmm-card px-3 py-4 text-center transition hover:border-cmm-red hover:shadow-red-glow"
              >
                <PadrinhoAvatar
                  nome={p.nome}
                  src={p.foto_url}
                  size={72}
                  papel={p.papel}
                  ehCaster={Boolean(p.eh_caster)}
                  padrinhoId={p.id}
                />
                <span className="line-clamp-2 text-sm text-cmm-text">
                  {p.nome}
                </span>
                <span className="text-xs text-cmm-muted">
                  {p.qtd_notas ?? 0}{" "}
                  {(p.qtd_notas ?? 0) === 1 ? "nota" : "notas"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
