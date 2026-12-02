import { Header } from "@/components/Header";
import { BatalhasListClient } from "@/components/BatalhasListClient";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Batalhas · CMM Notas",
  description: "Batalhas dos padrinhos do Crazy Metal Mind.",
};

export default async function BatalhasPage() {
  const session = await getSession();

  return (
    <>
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <BatalhasListClient autenticado={Boolean(session)} />
      </main>
    </>
  );
}
