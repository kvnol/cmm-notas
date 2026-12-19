import type { Metadata } from "next";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { BatalhaDetalheClient } from "@/components/BatalhaDetalheClient";
import { getSession } from "@/lib/auth";
import { pageTitle } from "@/lib/page-title";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

type Props = { params: Promise<{ slug: string }> };

async function tituloBatalha(slug: string): Promise<string> {
  if (!supabaseConfigured()) return pageTitle("Batalha");
  try {
    const { data } = await getSupabase()
      .from("batalhas")
      .select("titulo")
      .eq("slug", slug)
      .maybeSingle();
    return pageTitle(data?.titulo ?? "Batalha");
  } catch {
    return pageTitle("Batalha");
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const titulo = await tituloBatalha(params.slug);
  return {
    title: { absolute: titulo },
    description: titulo,
  };
}

export default async function BatalhaDetalhePage(props: Props) {
  const params = await props.params;
  const session = await getSession();
  const titulo = await tituloBatalha(params.slug);

  return (
    <>
      <DocumentTitle title={titulo} />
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
