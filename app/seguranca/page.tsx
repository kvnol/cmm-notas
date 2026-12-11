import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { PerfilLoginPrompt } from "@/components/PerfilLoginPrompt";
import { SegurancaEditor } from "@/components/SegurancaEditor";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Segurança");

export const metadata = {
  title: { absolute: TITULO },
  description: "Cadastre senha, e-mail e Google Authenticator.",
};

export const dynamic = "force-dynamic";

export default async function SegurancaPage() {
  const session = await getSession();

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        {!session ? <PerfilLoginPrompt /> : <SegurancaEditor />}
      </main>
    </>
  );
}
