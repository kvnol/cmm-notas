import { Suspense } from "react";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { RedefinirSenhaForm } from "@/components/RedefinirSenhaForm";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Nova senha");

export const metadata = {
  title: { absolute: TITULO },
  description: "Defina uma nova senha.",
};

export const dynamic = "force-dynamic";

export default async function RedefinirSenhaPage() {
  const session = await getSession();
  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <Suspense
          fallback={
            <p className="px-4 py-12 text-sm text-cmm-muted">Carregando…</p>
          }
        >
          <RedefinirSenhaForm />
        </Suspense>
      </main>
    </>
  );
}
