import Link from "next/link";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import type { NotaCasterPublica } from "@/lib/types";

type Props = {
  notas: NotaCasterPublica[];
};

export function AlbumCastersNotas({ notas }: Props) {
  if (!notas.length) return null;

  return (
    <section className="mt-4 w-full" aria-label="Notas dos casters">
      <h2 className="font-display text-sm tracking-wide text-cmm-muted">
        Casters
      </h2>
      <ul className="mt-2 w-full space-y-1.5">
        {notas.map((n) => {
          const corpo = (
            <>
              <PadrinhoAvatar
                nome={n.nome}
                src={n.foto_url}
                size={48}
                ehCaster
              />
              <span className="min-w-0 flex-1 truncate text-sm text-cmm-text">
                {n.nome}
              </span>
              <span className="shrink-0 font-display text-lg text-cmm-red">
                {n.nota.toFixed(1)}
              </span>
            </>
          );

          const className =
            "flex w-full items-center gap-2.5 rounded-md border border-cmm-border bg-cmm-bg/60 px-2 py-1.5 transition hover:border-cmm-red";

          return (
            <li key={n.id} className="w-full">
              {n.href ? (
                <Link href={n.href} className={className}>
                  {corpo}
                </Link>
              ) : (
                <span className={className}>{corpo}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
