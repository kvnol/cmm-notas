import Link from "next/link";

/** Links legais / app — vive na Conta (mobile sem rodapé global). */
export function ContaLinksLegais() {
  return (
    <nav
      aria-label="Informações e legal"
      className="space-y-3 border-t border-cmm-border pt-8 text-sm text-cmm-muted"
    >
      <p className="text-xs uppercase tracking-wide text-cmm-muted/80">App</p>
      <ul className="flex flex-col gap-2">
        <li>
          <Link href="/privacidade" className="hover:text-cmm-red">
            Privacidade
          </Link>
        </li>
        <li>
          <Link href="/termos" className="hover:text-cmm-red">
            Termos de uso
          </Link>
        </li>
        <li>
          <Link href="/voce-vs-podcast" className="hover:text-cmm-red">
            Você vs podcast
          </Link>
        </li>
      </ul>
      <p className="pt-2 text-xs">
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
    </nav>
  );
}
