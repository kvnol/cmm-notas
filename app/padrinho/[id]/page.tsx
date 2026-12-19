import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CommentsSection } from "@/components/CommentsSection";
import { CompatibilidadeAnel } from "@/components/CompatibilidadeAnel";
import { CompatibilidadeLogin } from "@/components/CompatibilidadeLogin";
import { DocumentTitle } from "@/components/DocumentTitle";
import { Header } from "@/components/Header";
import { NotaTopControl } from "@/components/NotaTopControl";
import { PadrinhoAvatar } from "@/components/PadrinhoAvatar";
import { PerfilAlbunsNotas } from "@/components/PerfilAlbunsNotas";
import { PerfilExtremosCompatibilidade } from "@/components/PerfilExtremosCompatibilidade";
import { SeguirPadrinho } from "@/components/SeguirPadrinho";
import { getSession } from "@/lib/auth";
import {
  carregarPerfilPublico,
  type AlbumNotaPadrinho,
} from "@/lib/padrinhos-perfil";
import { catalogHref } from "@/lib/catalog-url";
import {
  decodificarChavePerfil,
  partirRotuloMusical,
} from "@/lib/padrinhos-perfil-shared";
import { PAGE_SHELL } from "@/lib/page-shell";
import { pageTitle } from "@/lib/page-title";
import { supabaseConfigured } from "@/lib/supabase";
import {
  carregarCompatibilidade,
  carregarExtremosCompatibilidade,
  carregarMediaRecebidaTops,
  carregarNotasDosTops,
  type NotaTopResumo,
  type TipoTop,
} from "@/lib/top-notas";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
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

const linkClass = "transition hover:text-cmm-red";

type ItemTop = {
  texto: string;
  href: string | null;
  artista: string | null;
  titulo: string | null;
  ligarArtista: boolean;
};

function TopLista({
  titulo,
  itens,
  notas,
}: {
  titulo: string;
  itens: ItemTop[];
  notas?: {
    alvoId: string;
    tipo: TipoTop;
    resumo: NotaTopResumo;
    autenticado: boolean;
    podeAvaliar: boolean;
    mostrar: boolean;
  };
}) {
  if (!itens.length) return null;
  return (
    <section className="flex h-full flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card">
      <div className="flex flex-1 flex-col p-4 pb-0">
        <h2 className="font-display text-xl tracking-wide">{titulo}</h2>
        <ol className="mt-3 space-y-1.5">
          {itens.map((item, i) => (
            <li key={`${item.texto}-${i}`} className="flex gap-2 text-sm">
              <span className="w-5 shrink-0 font-display text-cmm-muted">
                {i + 1}
              </span>
              <span className="min-w-0">
                {item.ligarArtista && item.artista && item.titulo ? (
                  <>
                    <Link
                      href={catalogHref({ banda: item.artista })}
                      className={linkClass}
                    >
                      {item.artista}
                    </Link>
                    {" — "}
                    {item.href ? (
                      <Link href={item.href} className={linkClass}>
                        {item.titulo}
                      </Link>
                    ) : (
                      item.titulo
                    )}
                  </>
                ) : item.href ? (
                  <Link href={item.href} className={linkClass}>
                    {item.texto}
                  </Link>
                ) : (
                  item.texto
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {notas?.mostrar ? (
        <NotaTopControl
          key={`${notas.tipo}-${notas.resumo.minha ?? "nova"}-${notas.resumo.qtd}`}
          alvoId={notas.alvoId}
          tipo={notas.tipo}
          resumo={notas.resumo}
          autenticado={notas.autenticado}
          podeAvaliar={notas.podeAvaliar}
        />
      ) : (
        <div className="pb-4" aria-hidden />
      )}
    </section>
  );
}

function AlbunsDaNota({ albuns }: { albuns: AlbumNotaPadrinho[] }) {
  const visiveis = albuns.slice(0, 3);
  return (
    <p className="mt-1 text-xs text-cmm-muted">
      {visiveis.map((a, i) => (
        <span key={`${a.slug}-${i}`}>
          {i > 0 ? " · " : ""}
          <Link href={catalogHref({ banda: a.banda })} className={linkClass}>
            {a.banda}
          </Link>
          {" — "}
          <Link href={`/album/${a.slug}`} className={linkClass}>
            {a.album}
          </Link>
        </span>
      ))}
      {albuns.length > 3 ? ` · +${albuns.length - 3}` : ""}
    </p>
  );
}

export default async function PadrinhoPerfilPage(props: PageProps) {
  const params = await props.params;
  const session = await getSession();
  if (!supabaseConfigured()) notFound();
  const perfil = await carregarPerfilPublico(params.id);
  if (!perfil) notFound();

  const chave = decodificarChavePerfil(params.id);
  const canonico = perfil.nickname || perfil.id;
  if (chave !== canonico) redirect(`/padrinho/${canonico}`);

  const tab = pageTitle(perfil.nome);
  const ehDono = session?.sub === perfil.id;
  const [notasTops, compatibilidade, mediaPerfil, extremos] = await Promise.all(
    [
      carregarNotasDosTops(perfil.id, session?.sub ?? null),
      session && !ehDono
        ? carregarCompatibilidade(perfil, session.sub)
        : Promise.resolve(null),
      carregarMediaRecebidaTops(perfil.id),
      carregarExtremosCompatibilidade(perfil),
    ]
  );
  const notasDe = (tipo: TipoTop, resumo: NotaTopResumo) => ({
    alvoId: perfil.id,
    tipo,
    resumo,
    autenticado: Boolean(session),
    podeAvaliar: !ehDono,
    mostrar: notasTops.disponivel,
  });

  return (
    <>
      <DocumentTitle title={tab} />
      <Header
        padrinho={session ? { id: session.sub, nome: session.nome } : null}
      />
      <main className={`${PAGE_SHELL} py-6`}>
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
            ehCaster={perfil.eh_caster}
            padrinhoId={perfil.id}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
                {perfil.nome}
              </h1>
              {perfil.papel === "admin" || perfil.papel === "editor" ? (
                <span className="rounded border border-cmm-red/50 bg-cmm-red/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-cmm-red">
                  {perfil.papel === "admin" ? "Admin" : "Editor"}
                </span>
              ) : null}
            </div>
            {perfil.nickname && (
              <p className="mt-1 text-sm text-cmm-muted">@{perfil.nickname}</p>
            )}
            <p className="mt-1 text-sm text-cmm-muted">
              {perfil.qtd_notas}{" "}
              {perfil.qtd_notas === 1 ? "álbum avaliado" : "álbuns avaliados"}
              {perfil.qtd_programas_caster > 0 ? (
                <>
                  {" · "}
                  {perfil.qtd_programas_caster}{" "}
                  {perfil.qtd_programas_caster === 1
                    ? "programa como caster"
                    : "programas como caster"}
                </>
              ) : null}
            </p>
            {perfil.redes.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {perfil.redes.map((r, i) => (
                  <li key={`${r.url}-${i}`}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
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
            {!ehDono && (
              <SeguirPadrinho
                alvoId={perfil.id}
                nome={perfil.nome}
                autenticado={Boolean(session)}
              />
            )}
          </div>
        </div>

        {!ehDono && !session && <CompatibilidadeLogin />}
        {!ehDono && session && compatibilidade && (
          <CompatibilidadeAnel compatibilidade={compatibilidade} />
        )}
        {!ehDono && session && !compatibilidade && (
          <p className="mt-6 text-sm text-cmm-muted">Sem dados para comparar.</p>
        )}

        <div
          className={`mt-6 grid grid-cols-2 gap-3 ${
            perfil.qtd_programas_caster > 0
              ? "lg:grid-cols-6"
              : "lg:grid-cols-5"
          }`}
        >
          <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
              Média do perfil
            </p>
            <p className="mt-1 font-display text-3xl text-cmm-red">
              {mediaPerfil.media != null ? mediaPerfil.media.toFixed(1) : "—"}
            </p>
            {mediaPerfil.qtd > 0 && (
              <p className="mt-1 text-xs text-cmm-muted">
                {mediaPerfil.qtd}{" "}
                {mediaPerfil.qtd === 1 ? "nota" : "notas"} nos tops
              </p>
            )}
          </div>
          {perfil.qtd_programas_caster > 0 ? (
            <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
                Programas (caster)
              </p>
              <p className="mt-1 font-display text-3xl text-cmm-red">
                {perfil.qtd_programas_caster}
              </p>
            </div>
          ) : null}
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
              Média das notas
            </p>
            <p className="mt-1 font-display text-3xl text-cmm-red">
              {perfil.media_notas != null ? perfil.media_notas.toFixed(1) : "—"}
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
              <AlbunsDaNota albuns={perfil.albuns_maior} />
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
              <AlbunsDaNota albuns={perfil.albuns_menor} />
            )}
          </div>
        </div>

        {(perfil.top_bandas.length > 0 ||
          perfil.top_albuns.length > 0 ||
          perfil.top_musicas.length > 0) && (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <TopLista
              titulo="Top 5 bandas"
              itens={perfil.top_bandas.map((texto) => ({
                texto,
                href: catalogHref({ banda: texto }),
                artista: null,
                titulo: null,
                ligarArtista: false,
              }))}
              notas={notasDe("bandas", notasTops.bandas)}
            />
            <TopLista
              titulo="Top 5 álbuns"
              itens={perfil.top_albuns.map((texto, i) => {
                const partes = partirRotuloMusical(texto);
                const slug = perfil.top_albuns_slug[i] ?? null;
                return {
                  texto,
                  href: slug ? `/album/${slug}` : null,
                  artista: partes.artista,
                  titulo: partes.titulo,
                  ligarArtista: Boolean(partes.titulo),
                };
              })}
              notas={notasDe("albuns", notasTops.albuns)}
            />
            <TopLista
              titulo="Top 5 músicas"
              itens={perfil.top_musicas.map((texto) => {
                const partes = partirRotuloMusical(texto);
                return {
                  texto,
                  href: null,
                  artista: partes.artista,
                  titulo: partes.titulo,
                  ligarArtista: Boolean(partes.titulo),
                };
              })}
              notas={notasDe("musicas", notasTops.musicas)}
            />
          </div>
        )}

        <PerfilExtremosCompatibilidade
          mais={extremos.mais}
          menos={extremos.menos}
        />

        <CommentsSection
          apiPath={`/api/padrinhos/${perfil.id}/comentarios`}
          autenticado={Boolean(session)}
          titulo="Mural"
          vazio="Nenhum recado ainda."
          analyticsSlug={`padrinho-${perfil.id}`}
        />

        {perfil.albuns.length === 0 ? (
          <section className="mt-10">
            <h2 className="font-display text-2xl tracking-wide">
              Álbuns com nota
            </h2>
            <p className="mt-3 text-sm text-cmm-muted">
              Ainda não deu nota a nenhum álbum.
            </p>
          </section>
        ) : (
          <PerfilAlbunsNotas albuns={perfil.albuns} />
        )}
      </main>
    </>
  );
}
