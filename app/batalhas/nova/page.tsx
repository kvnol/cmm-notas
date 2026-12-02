import { redirect } from "next/navigation";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { BatalhaNovaClient } from "@/components/BatalhaNovaClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Nova batalha");

export const metadata = {
  title: { absolute: TITULO },
};

export default async function NovaBatalhaPage() {
  const session = await getSession();
  if (!session) {
    redirect("/batalhas");
  }

  return (
    <>
      <DocumentTitle title={TITULO} />
      <Header padrinho={{ id: session.sub, nome: session.nome }} />
      <main>
        <BatalhaNovaClient />
      </main>
    </>
  );
}
