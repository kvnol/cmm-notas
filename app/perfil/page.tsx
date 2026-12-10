import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { PerfilEditor } from "@/components/PerfilEditor";
import { PerfilLoginPrompt } from "@/components/PerfilLoginPrompt";
import { getSession } from "@/lib/auth";
import { carregarPerfilEditavel } from "@/lib/padrinhos-perfil";
import { pageTitle } from "@/lib/page-title";
import { supabaseConfigured } from "@/lib/supabase";

const TITULO = pageTitle("Perfil");

export const metadata = {
  title: { absolute: TITULO },
  description: "Edite foto, redes sociais e tops do seu perfil de padrinho.",
};

export const dynamic = "force-dynamic";

export default async function PerfilPage() {
  const session = await getSession();
  const perfil =
    session && supabaseConfigured()
      ? await carregarPerfilEditavel(session.sub)
      : null;

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        {!session || !perfil ? (
          <PerfilLoginPrompt />
        ) : (
          <PerfilEditor inicial={perfil} />
        )}
      </main>
    </>
  );
}
