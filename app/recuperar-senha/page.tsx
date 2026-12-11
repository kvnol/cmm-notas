import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { RecuperarSenhaForm } from "@/components/RecuperarSenhaForm";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Recuperar senha");

export const metadata = {
  title: { absolute: TITULO },
  description: "Peça um link para recuperar a senha.",
};

export const dynamic = "force-dynamic";

export default async function RecuperarSenhaPage() {
  const session = await getSession();
  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <RecuperarSenhaForm />
      </main>
    </>
  );
}
