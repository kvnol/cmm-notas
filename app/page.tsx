import { Suspense } from "react";
import { BemAvaliadosSection } from "@/components/BemAvaliadosSection";
import { CatalogClient } from "@/components/CatalogClient";
import { Header } from "@/components/Header";
import { OnboardingAtivacao } from "@/components/OnboardingAtivacao";
import { PerfilCompletudeAviso } from "@/components/PerfilCompletudeAviso";
import { CatalogPageSkeleton } from "@/components/Skeleton";
import { UltimosPadrinhos } from "@/components/UltimosPadrinhos";
import { getSession } from "@/lib/auth";
import { FACETAS_VAZIAS } from "@/lib/catalogo-facetas";
import { listarFacetasCatalogo } from "@/lib/catalogo-facetas-db";
import {
  carregarPerfilEditavel,
  listarUltimosPadrinhosNota,
  type PadrinhoResumo,
} from "@/lib/padrinhos-perfil";
import { avaliarCompletudePerfil } from "@/lib/perfil-completude";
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
      .order("criado_em", { ascending: false })
      .order("id", { ascending: true })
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
  const [inicial, ultimos, perfil, facetas] = await Promise.all([
    carregarInicial(),
    carregarUltimos(),
    session && supabaseConfigured()
      ? carregarPerfilEditavel(session.sub)
      : Promise.resolve(null),
    supabaseConfigured()
      ? listarFacetasCatalogo()
      : Promise.resolve(FACETAS_VAZIAS),
  ]);
  const completude = perfil ? avaliarCompletudePerfil(perfil) : null;

  return (
    <>
      <Header
        padrinho={
          session ? { id: session.sub, nome: session.nome } : null
        }
      />
      {completude && !completude.completo ? (
        <PerfilCompletudeAviso completude={completude} />
      ) : null}
      <OnboardingAtivacao autenticado={Boolean(session)} />
      {/* Stories: faixa curta acima do feed — nunca abaixo do infinite scroll */}
      <UltimosPadrinhos itens={ultimos} />
      <main>
        <Suspense fallback={<CatalogPageSkeleton />}>
          <CatalogClient
            inicial={inicial}
            facetas={facetas}
            autenticado={Boolean(session)}
            antesDaGrade={
              <BemAvaliadosSection
                autenticado={Boolean(session)}
                embutido
              />
            }
          />
        </Suspense>
      </main>
    </>
  );
}
