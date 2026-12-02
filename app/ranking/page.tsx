import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { RankingClient } from "@/components/RankingClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Ranking");

export const metadata = {
  title: { absolute: TITULO },
  description: "Estatísticas e rankings do Crazy Metal Mind.",
};

export default async function RankingPage() {
  const session = await getSession();

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <RankingClient />
      </main>
    </>
  );
}
