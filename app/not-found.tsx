import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-5xl tracking-wide text-cmm-red">404</h1>
      <p className="mt-2 text-cmm-muted">Página ou álbum não encontrado.</p>
      <Link
        href="/"
        className="mt-6 rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
      >
        Ir ao catálogo
      </Link>
    </main>
  );
}
