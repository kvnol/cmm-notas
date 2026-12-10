import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumCover } from "@/components/AlbumCover";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import { getSession } from "@/lib/auth";
import {
  carregarPerfilPublico,
  type AlbumNotaPadrinho,
} from "@/lib/padrinhos-perfil";
import { pageTitle } from "@/lib/page-title";
import { supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type PageProps = { params: { id: string } };

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  if (!supabaseConfigured()) {
    return { title: { absolute: pageTitle("Padrinho") } };
  }
  const perfil = await carregarPerfilPublico(params.id);
  return {
    title: { absolute: pageTitle(perfil?.nome ?? "Padrinho") },
    description: perfil
      ? `Perfil de ${perfil.nome} no Padrinhos CMM`
      : "Padrinho · Padrinhos CMM",
  };
}

function TopLista({ titulo, itens }: { titulo: string; itens: string[] }) {
  if (!itens.length) return null;
  return (
    <section className="rounded-lg border border-cmm-border bg-cmm-card p-4">
      <h2 className="font-display text-xl tracking-wide">{titulo}</h2>
      <ol className="mt-3 space-y-1.5">
        {itens.map((item, i) => (
          <li key={`${item}-${i}`} className="flex gap-2 text-sm">
            <span className="w-5 shrink-0 font-display text-cmm-muted">
              {i + 1}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function nomesAlbuns(albuns: AlbumNotaPadrinho[]): string {
  return albuns
    .slice(0, 3)
    .map((a) => `${a.banda} — ${a.album}`)
    .join(" · ");
}

export default async function PadrinhoPerfilPage({ params }: PageProps) {
  const session = await getSession();
  if (!supabaseConfigured()) notFound();
  const perfil = await carregarPerfilPublico(params.id);
  if (!perfil) notFound();

  const tab = pageTitle(perfil.nome);
  const ehDono = session?.sub === perfil.id;

  return (
    <>
      <DocumentTitle title={tab} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Link
          href="/padrinhos"
          className="text-sm text-cmm-muted transition hover:text-cmm-red"
        >
          ← Todos os padrinhos
        </Link>

        <div className="mt-5 flex flex-wrap items-start gap-5">
          <PadrinhoAvatar
            nome={perfil.nome}
            src={perfil.foto_url}
            size={112}
          />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
              {perfil.nome}
            </h1>
            <p className="mt-1 text-sm text-cmm-muted">
              {perfil.qtd_notas}{" "}
              {perfil.qtd_notas === 1 ? "álbum avaliado" : "álbuns avaliados"}
            </p>
            {perfil.redes.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {perfil.redes.map((r, i) => (
                  <li key={`${r.url}-${i}`}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded border border-cmm-border px-2.5 py-1 text-xs text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
                    >
                      {r.titulo}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {ehDono && (
              <Link
                href="/perfil"
                className="mt-3 inline-block text-sm text-cmm-red hover:underline"
              >
                Editar perfil
              </Link>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
              Notas dadas
            </p>
            <p className="mt-1 font-display text-3xl text-cmm-red">
              {perfil.qtd_notas}
            </p>
          </div>
          <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
              Maior nota
            </p>
            <p className="mt-1 font-display text-3xl text-cmm-red">
              {perfil.maior_nota != null ? perfil.maior_nota.toFixed(1) : "—"}
            </p>
            {perfil.albuns_maior.length > 0 && (
              <p className="mt-1 text-xs text-cmm-muted">
                {nomesAlbuns(perfil.albuns_maior)}
                {perfil.albuns_maior.length > 3
                  ? ` · +${perfil.albuns_maior.length - 3}`
                  : ""}
              </p>
            )}
          </div>
          <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
              Menor nota
            </p>
            <p className="mt-1 font-display text-3xl text-cmm-red">
              {perfil.menor_nota != null ? perfil.menor_nota.toFixed(1) : "—"}
            </p>
            {perfil.albuns_menor.length > 0 && (
              <p className="mt-1 text-xs text-cmm-muted">
                {nomesAlbuns(perfil.albuns_menor)}
                {perfil.albuns_menor.length > 3
                  ? ` · +${perfil.albuns_menor.length - 3}`
                  : ""}
              </p>
            )}
          </div>
        </div>

        {(perfil.top_bandas.length > 0 ||
          perfil.top_albuns.length > 0 ||
          perfil.top_musicas.length > 0) && (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <TopLista titulo="Top 10 bandas" itens={perfil.top_bandas} />
            <TopLista titulo="Top 10 álbuns" itens={perfil.top_albuns} />
            <TopLista titulo="Top 10 músicas" itens={perfil.top_musicas} />
          </div>
        )}

        <section className="mt-10">
          <h2 className="font-display text-2xl tracking-wide">
            Álbuns com nota
          </h2>
          {perfil.albuns.length === 0 ? (
            <p className="mt-3 text-sm text-cmm-muted">
              Ainda não deu nota a nenhum álbum.
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {perfil.albuns.map((a) => (
                <li key={`${a.slug}-${a.atualizado_em}`}>
                  <Link
                    href={`/album/${a.slug}`}
                    className="flex h-full flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card transition hover:border-cmm-red/70"
                  >
                    <AlbumCover
                      src={a.capa_url}
                      alt={`Capa de ${a.album} — ${a.banda}`}
                    />
                    <div className="flex flex-1 flex-col p-3">
                      <p className="truncate font-display text-base tracking-wide">
                        {a.banda}
                      </p>
                      <p className="truncate text-xs text-cmm-muted">
                        {a.album}
                      </p>
                      <p className="mt-auto pt-2 font-display text-xl text-cmm-red">
                        {a.nota.toFixed(1)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
