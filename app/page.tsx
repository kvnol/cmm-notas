import { Suspense } from "react";
import { CatalogClient } from "@/components/CatalogClient";
import { Header } from "@/components/Header";
import { getSession } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import type { AlbumStats } from "@/lib/types";

export const revalidate = 60;

async function carregarInicial(): Promise<{
  albuns: AlbumStats[];
  total: number;
  tem_mais: boolean;
}> {
  try {
    const supabase = getSupabase();
    const { data, count, error } = await supabase
      .from("albuns_com_stats")
      .select("*", { count: "exact" })
      .eq("ativo", true)
      .order("episodio", { ascending: false, nullsFirst: false })
      .range(0, 19);

    if (error) throw error;

    let albuns = (data ?? []) as AlbumStats[];
    const session = await getSession();
    if (session && albuns.length) {
      const { data: votos } = await supabase
        .from("votos")
        .select("album_id, nota")
        .eq("padrinho_id", session.sub)
        .in(
          "album_id",
          albuns.map((a) => a.id)
        );
      const mapa = new Map(
        (votos ?? []).map((v) => [v.album_id, Number(v.nota)])
      );
      albuns = albuns.map((a) => ({
        ...a,
        meu_voto: mapa.has(a.id) ? mapa.get(a.id)! : null,
      }));
    }

    const total = count ?? 0;
    return { albuns, total, tem_mais: total > 20 };
  } catch {
    return { albuns: [], total: 0, tem_mais: false };
  }
}

export default async function HomePage() {
  const session = await getSession();
  const inicial = await carregarInicial();

  return (
    <>
      <Header
        padrinho={
          session ? { id: session.sub, nome: session.nome } : null
        }
      />
      <main>
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-cmm-muted sm:px-6">
              Carregando catálogo…
            </div>
          }
        >
          <CatalogClient
            inicial={inicial}
            autenticado={Boolean(session)}
          />
        </Suspense>
      </main>
    </>
  );
}
