import Link from "next/link";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import type { NotaCasterPublica } from "@/lib/types";

type Props = {
  notas: NotaCasterPublica[];
};

export function AlbumCastersNotas({ notas }: Props) {
  if (!notas.length) return null;

  return (
    <ul className="mt-2 flex flex-wrap gap-2" aria-label="Notas dos casters">
      {notas.map((n) => {
        const corpo = (
          <>
            <PadrinhoAvatar
              nome={n.nome}
              src={n.foto_url}
              size={28}
              ehCaster
            />
            <span className="min-w-0 truncate text-xs text-cmm-text">
              {n.nome}
            </span>
            <span className="shrink-0 font-display text-sm text-cmm-red">
              {n.nota.toFixed(1)}
            </span>
          </>
        );

        const className =
          "inline-flex max-w-full items-center gap-1.5 rounded-full border border-cmm-border bg-cmm-bg/60 py-1 pl-1 pr-2.5 transition hover:border-cmm-red";

        return (
          <li key={n.id}>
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
  );
}
