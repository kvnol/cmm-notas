import Link from "next/link";

export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-4xl tracking-wide text-cmm-text">
        Offline
      </h1>
      <p className="mt-3 text-sm text-cmm-muted">
        Sem conexão. Páginas e listas que você abriu online ficam disponíveis
        aqui. Volte à rede para atualizar.
      </p>
      <Link
        href="/"
        className="mt-6 rounded bg-cmm-red px-4 py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover"
      >
        Ir ao início
      </Link>
    </main>
  );
}
