import Link from "next/link";
import type { ReactNode } from "react";
import { PAGE_SHELL } from "@/lib/page-shell";
import { DocumentTitle } from "./DocumentTitle";
import { Header } from "./Header";

type Props = {
  titulo: string;
  tituloAba: string;
  children: ReactNode;
};

export function PaginaLegal({ titulo, tituloAba, children }: Props) {
  return (
    <>
      <DocumentTitle title={tituloAba} />
      <Header />
      <main className={`${PAGE_SHELL} py-8`}>
        <div className="max-w-3xl">
        <p className="text-xs uppercase tracking-wider text-cmm-muted">
          Padrinhos CMM
        </p>
        <h1 className="mt-1 font-display text-4xl tracking-wide sm:text-5xl">
          {titulo}
        </h1>
        <p className="mt-2 text-sm text-cmm-muted">
          Atualizado em 19 de dezembro de 2026.
        </p>
        <div className="mt-8 space-y-8 text-sm leading-relaxed text-cmm-text [&_h2]:font-display [&_h2]:text-2xl [&_h2]:tracking-wide [&_li]:text-cmm-muted [&_p]:text-cmm-muted [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
          {children}
        </div>
        <p className="mt-10 text-sm text-cmm-muted">
          <Link href="/privacidade" className="hover:text-cmm-red">
            Privacidade
          </Link>
          <span className="mx-2">·</span>
          <Link href="/termos" className="hover:text-cmm-red">
            Termos de uso
          </Link>
        </p>
        </div>
      </main>
    </>
  );
}
