import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { BatalhasListClient } from "@/components/BatalhasListClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Batalhas");

export const metadata = {
  title: { absolute: TITULO },
  description: "Batalhas dos padrinhos do Crazy Metal Mind.",
};

export default async function BatalhasPage() {
  const session = await getSession();

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <BatalhasListClient autenticado={Boolean(session)} />
      </main>
    </>
  );
}
