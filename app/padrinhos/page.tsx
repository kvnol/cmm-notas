import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { PadrinhosListaClient } from "@/components/PadrinhosListaClient";
import { getSession } from "@/lib/auth";
import { listarPadrinhosPublicos } from "@/lib/padrinhos-perfil";
import { pageTitle } from "@/lib/page-title";
import { supabaseConfigured } from "@/lib/supabase";

const TITULO = pageTitle("Padrinhos");

export const metadata = {
  title: { absolute: TITULO },
  description: "Padrinhos cadastrados no Padrinhos CMM.",
};

export const dynamic = "force-dynamic";

export default async function PadrinhosPage() {
  const session = await getSession();
  let padrinhos: Awaited<ReturnType<typeof listarPadrinhosPublicos>> = [];
  if (supabaseConfigured()) {
    try {
      padrinhos = await listarPadrinhosPublicos();
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <PadrinhosListaClient padrinhos={padrinhos} />
      </main>
    </>
  );
}
