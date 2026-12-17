import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumCover } from "@/components/AlbumCover";
import { CommentsSection } from "@/components/CommentsSection";
import { DeezerEmbed } from "@/components/DeezerEmbed";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { PodcastPlayer } from "@/components/PodcastPlayer";
import { ScoreBadge } from "@/components/ScoreBadge";
import { OnboardingAlbumClient } from "@/components/OnboardingAlbumClient";
import { VoteControl } from "@/components/VoteControl";
import { VoteDistribution } from "@/components/VoteDistribution";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { getSession } from "@/lib/auth";
import { catalogVoltarHref } from "@/lib/catalog-url";
import { PAGE_SHELL } from "@/lib/page-shell";
import { pageTitle } from "@/lib/page-title";
import { buscarEpisodioPodcast } from "@/lib/podcast-rss";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import type { AlbumDetalhe, VotoPublico } from "@/lib/types";
import { notaPessoalValida } from "@/lib/votos";

export const dynamic = "force-dynamic";

type PageProps = {
  params: { slug: string };
  searchParams: { de?: string; onboarding?: string };
};

async function tituloAlbum(
  slug: string
): Promise<{ tab: string; description: string }> {
  if (!supabaseConfigured()) {
    return { tab: pageTitle("Álbum"), description: "Álbum · Padrinhos CMM" };
  }
  try {
    const { data } = await getSupabase()
      .from("albuns")
      .select("banda, album")
      .eq("slug", slug)
      .maybeSingle();
    if (!data) {
      return { tab: pageTitle("Álbum"), description: "Álbum · Padrinhos CMM" };
    }
    return {
      tab: pageTitle(`${data.banda} — ${data.album}`),
      description: `${data.album} de ${data.banda} · notas do podcast e dos padrinhos`,
    };
  } catch {
    return { tab: pageTitle("Álbum"), description: "Álbum · Padrinhos CMM" };
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const meta = await tituloAlbum(params.slug);
  return {
    title: { absolute: meta.tab },
    description: meta.description,
  };
}

function distribuicao(notas: number[]) {
  const buckets = Array.from({ length: 11 }, (_, i) => ({
    faixa: String(i),
    qtd: 0,
  }));
  for (const n of notas) {
    const idx = Math.min(10, Math.max(0, Math.round(n)));
    buckets[idx].qtd += 1;
  }
  return buckets;
}

async function carregar(slug: string): Promise<AlbumDetalhe | null> {
  try {
    const supabase = getSupabase();
    const { data: album, error } = await supabase
      .from("albuns_com_stats")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !album) return null;

    const { data: votosRaw } = await supabase
      .from("votos")
      .select("nota, atualizado_em, padrinho_id, padrinhos(id, nome)")
      .eq("album_id", album.id)
      .order("atualizado_em", { ascending: false });

    const votos: VotoPublico[] = (votosRaw ?? []).map((v) => {
      const p = v.padrinhos as unknown as { id?: string; nome: string } | null;
      return {
        nota: Number(v.nota),
        padrinho_id: p?.id ?? v.padrinho_id ?? null,
        padrinho_nome: p?.nome ?? "Padrinho",
        atualizado_em: v.atualizado_em,
      };
    });

    const session = await getSession();
    let meu_voto: number | null = null;
    if (session) {
      const { data: meu } = await supabase
        .from("votos")
        .select("nota")
        .eq("album_id", album.id)
        .eq("padrinho_id", session.sub)
        .maybeSingle();
      const nota = meu != null ? Number(meu.nota) : NaN;
      if (notaPessoalValida(nota)) meu_voto = nota;
    }

    return {
      ...(album as AlbumDetalhe),
      meu_voto,
      votos,
      distribuicao: distribuicao(votos.map((v) => v.nota)),
    };
  } catch {
    return null;
  }
}

export default async function AlbumPage({ params, searchParams }: PageProps) {
  const session = await getSession();
  const album = await carregar(params.slug);
  if (!album) notFound();
  const podcast = await buscarEpisodioPodcast(album.episodio);
  const tab = pageTitle(`${album.banda} — ${album.album}`);
  const voltarHref = catalogVoltarHref(searchParams.de);
  const modoOnboarding = searchParams.onboarding === "1" && Boolean(session);

  return (
    <>
      <DocumentTitle title={tab} />
      <Header
        padrinho={
          session ? { id: session.sub, nome: session.nome } : null
        }
      />
      <main className={`${PAGE_SHELL} py-6`}>
        <Link
          href={voltarHref}
          className="text-sm text-cmm-muted transition hover:text-cmm-red"
        >
          ← Voltar ao catálogo
        </Link>

        <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
          <AlbumCover
            src={album.capa_url}
            alt={`Capa de ${album.album} — ${album.banda}`}
            sizes="(max-width: 768px) 100vw, 320px"
            priority
            className="rounded-lg border border-cmm-border"
          />

          <div className="space-y-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-cmm-muted">
                {album.episodio != null
                  ? `Episódio ${album.episodio}`
                  : "Episódio —"}
              </p>
              <h1 className="mt-1 font-display text-4xl tracking-wide sm:text-5xl">
                {album.banda}
              </h1>
              <p className="mt-1 text-lg text-cmm-muted">{album.album}</p>
            </div>

            <div className="flex max-w-md gap-3">
              <ScoreBadge
                label="Podcast"
                value={Number(album.nota_podcast)}
              />
              <ScoreBadge
                label="Padrinhos"
                value={
                  album.media_padrinhos != null
                    ? Number(album.media_padrinhos)
                    : null
                }
                votos={album.qtd_votos}
              />
            </div>

            {modoOnboarding ? (
              <OnboardingAlbumClient
                slug={album.slug}
                autenticado={!!session}
                notaInicial={album.meu_voto ?? null}
              />
            ) : (
              <VoteControl
                slug={album.slug}
                autenticado={!!session}
                notaInicial={album.meu_voto ?? null}
              />
            )}

            {podcast && (
              <PodcastPlayer
                episodio={podcast}
                albumSlug={album.slug}
                banda={album.banda}
                albumNome={album.album}
              />
            )}

            {album.deezer_album_id != null && (
              <DeezerEmbed
                albumId={album.deezer_album_id}
                titulo={`${album.banda} — ${album.album}`}
              />
            )}

            <section>
              <h2 className="font-display text-xl tracking-wide">
                Distribuição
              </h2>
              <div className="mt-3">
                <VoteDistribution distribuicao={album.distribuicao} />
              </div>
            </section>

            <section>
              <h2 className="font-display text-xl tracking-wide">
                Quem votou
              </h2>
              {album.votos.length === 0 ? (
                <p className="mt-2 text-sm text-cmm-muted">Nenhum voto ainda.</p>
              ) : session ? (
                <ul className="mt-3 max-h-[480px] divide-y divide-cmm-border overflow-y-auto overscroll-contain rounded-lg border border-cmm-border">
                  {album.votos.map((v, i) => (
                    <li
                      key={`${v.padrinho_id ?? v.padrinho_nome}-${i}`}
                      className="flex items-center justify-between px-4 py-2.5 text-sm"
                    >
                      {v.padrinho_id ? (
                        <Link
                          href={perfilHref(v.padrinho_id)}
                          className="transition hover:text-cmm-red"
                        >
                          {v.padrinho_nome}
                        </Link>
                      ) : (
                        <span>{v.padrinho_nome}</span>
                      )}
                      <span className="font-display text-lg text-cmm-red">
                        {v.nota.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-cmm-muted">
                  Entre como padrinho para ver a lista de votos.
                </p>
              )}
            </section>
          </div>
        </div>

        <CommentsSection slug={album.slug} autenticado={!!session} />
      </main>
    </>
  );
}
