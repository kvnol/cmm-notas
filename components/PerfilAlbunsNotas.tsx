"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlbumCover } from "@/components/AlbumCover";
import { Select } from "@/components/Select";
import { catalogHref } from "@/lib/catalog-url";
import {
  ordenarAlbunsNota,
  type AlbumNotaPadrinho,
  type OrdemAlbunsNota,
} from "@/lib/padrinhos-perfil-shared";

const ORDENS: { value: OrdemAlbunsNota; label: string }[] = [
  { value: "recentes", label: "Mais recentes" },
  { value: "nota_desc", label: "Maior nota" },
  { value: "nota_asc", label: "Menor nota" },
];

export function PerfilAlbunsNotas({ albuns }: { albuns: AlbumNotaPadrinho[] }) {
  const [ordem, setOrdem] = useState<OrdemAlbunsNota>("recentes");
  const lista = useMemo(
    () => ordenarAlbunsNota(albuns, ordem),
    [albuns, ordem]
  );

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl tracking-wide">Álbuns com nota</h2>
        <label className="flex flex-col gap-1 text-xs text-cmm-muted">
          Ordenar
          <Select
            value={ordem}
            onChange={(e) => setOrdem(e.target.value as OrdemAlbunsNota)}
            className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
            aria-label="Ordenar álbuns pela nota"
          >
            {ORDENS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {lista.map((a) => (
          <li key={`${a.slug}-${a.atualizado_em}`}>
            <div className="flex h-full flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card transition hover:border-cmm-red/70">
              <Link href={`/album/${a.slug}`}>
                <AlbumCover
                  src={a.capa_url}
                  alt={`Capa de ${a.album} — ${a.banda}`}
                />
              </Link>
              <div className="flex flex-1 flex-col p-3">
                <Link
                  href={catalogHref({ banda: a.banda })}
                  className="truncate font-display text-base tracking-wide transition hover:text-cmm-red"
                >
                  {a.banda}
                </Link>
                <Link
                  href={`/album/${a.slug}`}
                  className="truncate text-xs text-cmm-muted transition hover:text-cmm-text"
                >
                  {a.album}
                </Link>
                <p className="mt-auto pt-2 font-display text-xl text-cmm-red">
                  {a.nota.toFixed(1)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
