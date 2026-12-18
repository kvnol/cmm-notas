import Link from "next/link";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import { corCompatibilidade } from "@/lib/compatibilidade";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import type { PadrinhoCompatRank } from "@/lib/top-notas";

function Lista({
  titulo,
  itens,
}: {
  titulo: string;
  itens: PadrinhoCompatRank[];
}) {
  if (!itens.length) return null;
  return (
    <section className="flex h-full flex-col rounded-lg border border-cmm-border bg-cmm-card p-4">
      <h2 className="font-display text-xl tracking-wide">{titulo}</h2>
      <ol className="mt-3 space-y-2">
        {itens.map((item, i) => {
          const cor = corCompatibilidade(item.percentual);
          return (
            <li key={item.id}>
              <Link
                href={perfilHref(item.id, item.nickname)}
                className="flex items-center gap-3 rounded-md px-1 py-1 transition hover:bg-cmm-bg"
              >
                <span className="w-5 shrink-0 font-display text-cmm-muted">
                  {i + 1}
                </span>
                <PadrinhoAvatar
                  nome={item.nome}
                  src={item.foto_url}
                  size={36}
                  padrinhoId={item.id}
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {item.nome}
                </span>
                <span
                  className="shrink-0 font-display text-lg tracking-wide"
                  style={{ color: cor }}
                >
                  {item.percentual}%
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function PerfilExtremosCompatibilidade({
  mais,
  menos,
}: {
  mais: PadrinhoCompatRank[];
  menos: PadrinhoCompatRank[];
}) {
  if (!mais.length && !menos.length) return null;
  return (
    <div className="mt-8 grid gap-4 md:grid-cols-2">
      <Lista titulo="Top 5 mais compatíveis" itens={mais} />
      <Lista titulo="Top 5 menos compatíveis" itens={menos} />
    </div>
  );
}
