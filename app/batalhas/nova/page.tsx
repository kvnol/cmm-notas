import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { BatalhaNovaClient } from "@/components/BatalhaNovaClient";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Nova batalha · CMM Notas",
};

export default async function NovaBatalhaPage() {
  const session = await getSession();
  if (!session) {
    redirect("/batalhas");
  }

  return (
    <>
      <Header padrinho={{ id: session.sub, nome: session.nome }} />
      <main>
        <BatalhaNovaClient />
      </main>
    </>
  );
}
