import Link from "next/link";

export function Rodape() {
  return (
    <footer className="mt-auto hidden shrink-0 border-t border-cmm-border/80 px-4 py-6 text-center text-xs text-cmm-muted md:block">
      <nav
        aria-label="Informações legais"
        className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
      >
        <Link href="/privacidade" className="hover:text-cmm-red">
          Privacidade
        </Link>
        <span aria-hidden>·</span>
        <Link href="/termos" className="hover:text-cmm-red">
          Termos de uso
        </Link>
      </nav>
      <p className="mt-3">
        Desenvolvido com amor por{" "}
        <a
          href="https://kevinoliveira.com.br/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-cmm-text underline-offset-2 hover:text-cmm-red hover:underline"
        >
          Kevin Oliveira
        </a>
      </p>
    </footer>
  );
}
