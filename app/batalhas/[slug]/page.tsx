import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { BatalhaDetalheClient } from "@/components/BatalhaDetalheClient";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!supabaseConfigured()) {
    return { title: "Batalha" };
  }
  try {
    const { data } = await getSupabase()
      .from("batalhas")
      .select("titulo")
      .eq("slug", params.slug)
      .maybeSingle();
    if (!data?.titulo) return { title: "Batalha" };
    return {
      title: data.titulo,
      description: `Batalha: ${data.titulo}`,
    };
  } catch {
    return { title: "Batalha" };
  }
}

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
