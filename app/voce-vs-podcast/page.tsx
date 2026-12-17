import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { VoceVsPodcastClient } from "@/components/VoceVsPodcastClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";
import { supabaseConfigured } from "@/lib/supabase";
import { carregarComparacaoVsPodcast } from "@/lib/voce-vs-podcast";

const TITULO = pageTitle("Você vs. Podcast");

export const metadata = {
  title: { absolute: TITULO },
  description:
    "Compare suas notas de álbuns com as do podcast Crazy Metal Mind.",
};

export const dynamic = "force-dynamic";

export default async function VoceVsPodcastPage() {
  const session = await getSession();
  const comparacao =
    session && supabaseConfigured()
      ? await carregarComparacaoVsPodcast(session.sub)
      : null;

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <VoceVsPodcastClient
          autenticado={Boolean(session)}
          comparacao={comparacao}
        />
      </main>
    </>
  );
}
