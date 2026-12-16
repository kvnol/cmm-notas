import { Suspense } from "react";
import { CatalogClient } from "@/components/CatalogClient";
import { Header } from "@/components/Header";
import { UltimosPadrinhos } from "@/components/UltimosPadrinhos";
import { getSession } from "@/lib/auth";
import {
  listarUltimosPadrinhosNota,
  type PadrinhoResumo,
} from "@/lib/padrinhos-perfil";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import type { AlbumStats } from "@/lib/types";
import { anexarMeusVotos, mapaNotasPessoais } from "@/lib/votos";

export const dynamic = "force-dynamic";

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
    let mapa: Map<string, number> | null = null;
    if (session && albuns.length) {
      const { data: votos } = await supabase
        .from("votos")
        .select("album_id, nota")
        .eq("padrinho_id", session.sub)
        .in(
          "album_id",
          albuns.map((a) => a.id)
        );
      mapa = mapaNotasPessoais(votos ?? []);
    }
    albuns = anexarMeusVotos(albuns, mapa);

    const total = count ?? 0;
    return { albuns, total, tem_mais: total > 20 };
  } catch {
    return { albuns: [], total: 0, tem_mais: false };
  }
}

async function carregarUltimos(): Promise<PadrinhoResumo[]> {
  if (!supabaseConfigured()) return [];
  try {
    return await listarUltimosPadrinhosNota();
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const session = await getSession();
  const [inicial, ultimos] = await Promise.all([
    carregarInicial(),
    carregarUltimos(),
  ]);

  return (
    <>
      <Header
        padrinho={
          session ? { id: session.sub, nome: session.nome } : null
        }
      />
      <UltimosPadrinhos itens={ultimos} />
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
