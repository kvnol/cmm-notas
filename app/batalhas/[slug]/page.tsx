import { Header } from "@/components/Header";
import { BatalhaDetalheClient } from "@/components/BatalhaDetalheClient";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Batalha · CMM Notas",
};

type Props = { params: { slug: string } };

export default async function BatalhaDetalhePage({ params }: Props) {
  const session = await getSession();

  return (
    <>
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main>
        <BatalhaDetalheClient
          slug={params.slug}
          autenticado={Boolean(session)}
        />
      </main>
    </>
  );
}
