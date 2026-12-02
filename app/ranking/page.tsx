import { Header } from "@/components/Header";
import { RankingClient } from "@/components/RankingClient";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Ranking · CMM Notas",
  description: "Estatísticas e rankings do Crazy Metal Mind.",
};

export default async function RankingPage() {
  const session = await getSession();

  return (
    <>
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <RankingClient />
      </main>
    </>
  );
}
