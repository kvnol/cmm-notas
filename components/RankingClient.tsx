"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalogHref } from "@/lib/catalog-url";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import {
  contar,
  distanciaPodcastPadrinhos,
  listarAlbunsMelhoresMedias,
  listarAnosDisponiveis,
  listarBandasMelhoresMedias,
  listarMaiorDivergencia,
  listarMaisVotados,
  listarMediasBaixas,
  listarNota10,
  listarQuase10,
  listarTopMediaPadrinhos,
  MIN_NOTAS_MEDIA_PADRINHO,
  MIN_VOTOS_TOP_MEDIA,
  type AlbumRanking,
  type ContagemItem,
  type FonteNota,
  type MediaGrupoRanking,
  type PadrinhoRanking,
  type RankingPadrinhos,
} from "@/lib/ranking";

const PADRINHOS_VAZIO: RankingPadrinhos = {
  mais_notas: [],
  maiores_medias: [],
  menores_medias: [],
};

const PAGE_SIZE = 10;

const FONTES: { value: FonteNota; label: string }[] = [
  { value: "podcast", label: "Podcast" },
  { value: "padrinhos", label: "Padrinhos" },
];

function notaExibida(a: AlbumRanking, fonte: FonteNota): string {
  const p = Number(a.nota_podcast).toFixed(1);
  const d =
    a.media_padrinhos == null ? "—" : Number(a.media_padrinhos).toFixed(1);
  if (fonte === "padrinhos") return d;
  if (fonte === "ambos") return `${p} / ${d}`;
  return p;
}

function FonteFiltro({
  fonte,
  onChange,
}: {
  fonte: FonteNota;
  onChange: (f: FonteNota) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Fonte da nota">
      {FONTES.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => onChange(f.value)}
          className={`rounded px-2.5 py-1.5 text-sm transition ${
            fonte === f.value
              ? "bg-cmm-red text-white"
              : "border border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
          }`}
          aria-pressed={fonte === f.value}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

function AnoFiltro({
  anos,
  ano,
  onChange,
}: {
  anos: number[];
  ano: number | null;
  onChange: (ano: number | null) => void;
}) {
  return (
    <label className="mt-2 flex items-center gap-2 text-xs text-cmm-muted">
      Ano
      <select
        value={ano == null ? "" : String(ano)}
        onChange={(e) => {
          const v = e.target.value;
          onChange(v ? Number(v) : null);
        }}
        className="rounded border border-cmm-border bg-cmm-bg px-2 py-0.5 text-xs text-cmm-text"
        aria-label="Filtrar por ano"
      >
        <option value="">Todos</option>
        {anos.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Tags horizontais só com anos que existem no catálogo (crescente). */
function AnoTagsFiltro({
  anos,
  ano,
  onChange,
}: {
  anos: number[];
  ano: number | null;
  onChange: (ano: number) => void;
}) {
  const anosAsc = useMemo(
    () => [...anos].sort((a, b) => a - b),
    [anos]
  );
  if (anosAsc.length === 0) return null;

  return (
    <div className="mt-2" role="group" aria-label="Filtrar por ano">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {anosAsc.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => onChange(a)}
            className={`shrink-0 rounded px-3 py-1.5 text-sm transition ${
              ano === a
                ? "bg-cmm-red text-white"
                : "border border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
            }`}
            aria-pressed={ano === a}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}

function useInfiniteSlice<T>(itens: T[], pageSize = PAGE_SIZE) {
  const [visiveis, setVisiveis] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisiveis(pageSize);
  }, [itens, pageSize]);

  const slice = itens.slice(0, visiveis);
  const temMais = visiveis < itens.length;

  useEffect(() => {
    const root = scrollRef.current;
    const el = sentinelRef.current;
    if (!root || !el || !temMais) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setVisiveis((n) => Math.min(n + pageSize, itens.length));
      },
      { root, rootMargin: "80px 0px", threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [temMais, pageSize, itens.length, slice.length]);

  return { slice, temMais, scrollRef, sentinelRef };
}

function BlockShell({
  titulo,
  subtitulo,
  filtro,
  children,
  empty,
  isEmpty,
  scrollRef,
}: {
  titulo: string;
  subtitulo?: string;
  filtro?: React.ReactNode;
  children: React.ReactNode;
  empty: string;
  isEmpty: boolean;
  scrollRef: React.MutableRefObject<HTMLDivElement | null>;
}) {
  return (
    <section className="flex max-h-[480px] min-h-0 flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card">
      <header className="shrink-0 border-b border-cmm-border px-4 py-3">
        <h2 className="font-display text-xl tracking-wide text-cmm-text sm:text-2xl">
          {titulo}
        </h2>
        {subtitulo ? (
          <p className="mt-0.5 text-xs text-cmm-muted">{subtitulo}</p>
        ) : null}
        {filtro}
      </header>
      <div
        ref={(node) => {
          scrollRef.current = node;
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
      >
        {isEmpty ? (
          <p className="px-1 text-sm text-cmm-muted">{empty}</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function AlbumRow({
  a,
  fonte,
  rank,
  valorDireito,
  detalhe,
}: {
  a: AlbumRanking;
  fonte?: FonteNota;
  rank: number;
  valorDireito?: string;
  detalhe?: string;
}) {
  return (
    <li>
      <Link
        href={`/album/${a.slug}`}
        className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80"
      >
        <span className="w-6 shrink-0 text-right font-display text-base text-cmm-muted">
          {rank}
        </span>
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cmm-bg">
          {a.capa_url ? (
            <Image
              src={a.capa_url}
              alt=""
              fill
              className="object-cover"
              sizes="40px"
              unoptimized
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-cmm-card to-cmm-red/30" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-sm tracking-wide text-cmm-text">
            {a.banda}
          </p>
          <p className="truncate text-xs text-cmm-muted">{a.album}</p>
          {detalhe ? (
            <p className="truncate text-[11px] text-cmm-muted/80">{detalhe}</p>
          ) : null}
        </div>
        <span className="shrink-0 font-display text-lg text-cmm-red">
          {valorDireito ?? (fonte ? notaExibida(a, fonte) : "—")}
        </span>
      </Link>
    </li>
  );
}

function ContagemBlock({
  titulo,
  itens,
  empty,
  filtro,
}: {
  titulo: string;
  itens: ContagemItem[];
  empty: string;
  filtro: "banda" | "genero" | "ano";
}) {
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(itens);

  return (
    <BlockShell
      titulo={titulo}
      empty={empty}
      isEmpty={itens.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((item, i) => {
          const href =
            filtro === "banda"
              ? catalogHref({ banda: item.chave })
              : filtro === "genero"
                ? catalogHref({ genero: item.chave })
                : catalogHref({ ano: item.chave });

          return (
            <li key={item.chave}>
              <Link
                href={href}
                className="flex items-center justify-between rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="w-6 text-right font-display text-base text-cmm-muted">
                    {i + 1}
                  </span>
                  <span className="truncate text-sm text-cmm-text">
                    {item.chave}
                  </span>
                </span>
                <span className="shrink-0 font-display text-lg text-cmm-red">
                  {item.qtd}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

function PadrinhoBlock({
  titulo,
  subtitulo,
  itens,
  empty,
  valor,
}: {
  titulo: string;
  subtitulo: string;
  itens: PadrinhoRanking[];
  empty: string;
  valor: "qtd" | "media";
}) {
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(itens);

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      empty={empty}
      isEmpty={itens.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((p, i) => (
          <li
            key={p.id}
            className="flex items-center justify-between rounded-md px-1.5 py-1.5"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="w-6 text-right font-display text-base text-cmm-muted">
                {i + 1}
              </span>
              <span className="min-w-0">
                <Link
                  href={perfilHref(p.id, p.nickname)}
                  className="block truncate text-sm text-cmm-text transition hover:text-cmm-red"
                >
                  {p.nome}
                </Link>
                {valor === "media" ? (
                  <span className="text-xs text-cmm-muted">
                    {p.qtd} {p.qtd === 1 ? "nota" : "notas"}
                  </span>
                ) : null}
              </span>
            </span>
            <span className="shrink-0 font-display text-lg text-cmm-red">
              {valor === "media" ? p.media.toFixed(1) : p.qtd}
            </span>
          </li>
        ))}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

function AlbumBlock({
  titulo,
  subtitulo,
  albuns,
  listar,
}: {
  titulo: string;
  subtitulo: string;
  albuns: AlbumRanking[];
  listar: (albuns: AlbumRanking[], fonte: FonteNota) => AlbumRanking[];
}) {
  const [fonte, setFonte] = useState<FonteNota>("podcast");
  const filtrados = useMemo(
    () => listar(albuns, fonte),
    [albuns, fonte, listar]
  );
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(filtrados);

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      filtro={<FonteFiltro fonte={fonte} onChange={setFonte} />}
      empty="Nenhum álbum neste bloco."
      isEmpty={filtrados.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((a, i) => (
          <AlbumRow key={a.id} a={a} fonte={fonte} rank={i + 1} />
        ))}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

function MediaGrupoBlock({
  titulo,
  subtitulo,
  itens,
  anos = [],
  empty,
  detalheQtd,
  comFonte = false,
  comAno = true,
  anoComoTags = false,
}: {
  titulo: string;
  subtitulo: string;
  itens: (ano: number | null, fonte: FonteNota) => MediaGrupoRanking[];
  anos?: number[];
  empty: string | ((fonte: FonteNota) => string);
  detalheQtd: (qtd: number, fonte: FonteNota) => string;
  /** Exibe filtro podcast / padrinhos (ex.: médias de bandas). */
  comFonte?: boolean;
  /** Filtro por ano (select ou tags). */
  comAno?: boolean;
  /** Tags horizontais de ano (crescente); seleciona o mais antigo por padrão. */
  anoComoTags?: boolean;
}) {
  const [ano, setAno] = useState<number | null>(null);
  const [fonte, setFonte] = useState<FonteNota>("padrinhos");
  const anosAsc = useMemo(
    () => [...anos].sort((a, b) => a - b),
    [anos]
  );

  useEffect(() => {
    if (!comAno || !anoComoTags || anosAsc.length === 0) return;
    if (ano != null && anosAsc.includes(ano)) return;
    setAno(anosAsc[0]!);
  }, [comAno, anoComoTags, anosAsc, ano]);

  const aguardandoAno =
    comAno && anoComoTags && (ano == null || anosAsc.length === 0);
  const filtrados = useMemo(() => {
    if (aguardandoAno) return [];
    return itens(comAno ? ano : null, fonte);
  }, [itens, ano, fonte, aguardandoAno, comAno]);
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(filtrados);
  const emptyMsg = typeof empty === "function" ? empty(fonte) : empty;
  const temFiltro = comFonte || comAno;

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      filtro={
        temFiltro ? (
          <div className="space-y-1">
            {comFonte ? (
              <FonteFiltro fonte={fonte} onChange={setFonte} />
            ) : null}
            {comAno ? (
              anoComoTags ? (
                <AnoTagsFiltro
                  anos={anosAsc}
                  ano={ano}
                  onChange={setAno}
                />
              ) : (
                <AnoFiltro anos={anos} ano={ano} onChange={setAno} />
              )
            ) : null}
          </div>
        ) : undefined
      }
      empty={emptyMsg}
      isEmpty={!aguardandoAno && filtrados.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((item, i) => {
          const corpo = (
            <>
              <span className="w-6 shrink-0 text-right font-display text-base text-cmm-muted">
                {i + 1}
              </span>
              {item.slug ? (
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cmm-bg">
                  {item.capa_url ? (
                    <Image
                      src={item.capa_url}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="40px"
                      unoptimized
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-cmm-card to-cmm-red/30" />
                  )}
                </div>
              ) : null}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-cmm-text">
                  {item.rotulo}
                </span>
                <span className="text-xs text-cmm-muted">
                  {detalheQtd(item.qtd, fonte)}
                </span>
              </span>
              <span className="shrink-0 font-display text-lg text-cmm-red">
                {item.media.toFixed(1)}
              </span>
            </>
          );

          return (
            <li key={item.chave}>
              {item.slug ? (
                <Link
                  href={`/album/${item.slug}`}
                  className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80"
                >
                  {corpo}
                </Link>
              ) : (
                <Link
                  href={catalogHref({ banda: item.chave })}
                  className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80"
                >
                  {corpo}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

function AlbumMetricBlock({
  titulo,
  subtitulo,
  albuns,
  listar,
  empty,
  valor,
}: {
  titulo: string;
  subtitulo: string;
  albuns: AlbumRanking[];
  listar: (albuns: AlbumRanking[]) => AlbumRanking[];
  empty: string;
  valor: "media" | "votos" | "divergencia";
}) {
  const filtrados = useMemo(() => listar(albuns), [albuns, listar]);
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(filtrados);

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      empty={empty}
      isEmpty={filtrados.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((a, i) => {
          const media =
            a.media_padrinhos == null
              ? null
              : Number(a.media_padrinhos).toFixed(1);
          const podcast = Number(a.nota_podcast).toFixed(1);
          const delta = distanciaPodcastPadrinhos(a);
          const votos = Number(a.qtd_votos);

          if (valor === "votos") {
            return (
              <AlbumRow
                key={a.id}
                a={a}
                rank={i + 1}
                valorDireito={String(votos)}
                detalhe={media != null ? `média ${media}` : undefined}
              />
            );
          }

          if (valor === "divergencia") {
            return (
              <AlbumRow
                key={a.id}
                a={a}
                rank={i + 1}
                valorDireito={delta != null ? `Δ ${delta.toFixed(1)}` : "—"}
                detalhe={`${podcast} podcast · ${media ?? "—"} padrinhos`}
              />
            );
          }

          return (
            <AlbumRow
              key={a.id}
              a={a}
              rank={i + 1}
              valorDireito={media ?? "—"}
              detalhe={`${votos} ${votos === 1 ? "voto" : "votos"}`}
            />
          );
        })}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

export function RankingClient() {
  const [albuns, setAlbuns] = useState<AlbumRanking[]>([]);
  const [padrinhos, setPadrinhos] =
    useState<RankingPadrinhos>(PADRINHOS_VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await fetch("/api/ranking");
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Erro ao carregar ranking.");
      setAlbuns(json.albuns ?? []);
      setPadrinhos(json.padrinhos ?? PADRINHOS_VAZIO);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar ranking.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const bandas = useMemo(
    () => contar(albuns.map((a) => a.banda.trim())),
    [albuns]
  );
  const generos = useMemo(
    () => contar(albuns.flatMap((a) => a.generos ?? (a.genero ? [a.genero] : []))),
    [albuns]
  );
  const anos = useMemo(() => contar(albuns.map((a) => a.ano)), [albuns]);
  const anosFiltro = useMemo(() => listarAnosDisponiveis(albuns), [albuns]);
  const bandasMedias = useCallback(
    (ano: number | null, fonte: FonteNota) =>
      listarBandasMelhoresMedias(albuns, ano, fonte),
    [albuns]
  );
  const albunsMedias = useCallback(
    (ano: number | null, fonte: FonteNota) =>
      listarAlbunsMelhoresMedias(albuns, ano, fonte),
    [albuns]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
        Ranking
      </h1>
      <p className="mt-2 text-sm text-cmm-muted">
        Estatísticas da história do CMM — notas, bandas, gêneros, anos e
        padrinhos. Cada bloco de nota tem filtro próprio (podcast / padrinhos).
      </p>

      {erro && (
        <p className="mt-4 text-sm text-red-300" role="alert">
          {erro}
        </p>
      )}

      {carregando && albuns.length === 0 ? (
        <p className="mt-8 text-sm text-cmm-muted">Carregando ranking…</p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <AlbumBlock
            titulo="Nota 10"
            subtitulo="Álbuns que bateram 10,0 na fonte do bloco."
            albuns={albuns}
            listar={listarNota10}
          />
          <AlbumBlock
            titulo="Quase 10"
            subtitulo="Somente nota 9,9 — quase perfeitos."
            albuns={albuns}
            listar={listarQuase10}
          />
          <AlbumBlock
            titulo="Médias baixas"
            subtitulo="Abaixo de 4,0 (equivalente ao “abaixo de 40” numa escala 0–100)."
            albuns={albuns}
            listar={listarMediasBaixas}
          />
          <AlbumMetricBlock
            titulo="Top da galera"
            subtitulo={`Média dos padrinhos com pelo menos ${MIN_VOTOS_TOP_MEDIA} votos.`}
            albuns={albuns}
            listar={listarTopMediaPadrinhos}
            empty={`Nenhum álbum com ${MIN_VOTOS_TOP_MEDIA}+ votos ainda.`}
            valor="media"
          />
          <AlbumMetricBlock
            titulo="Mais votados"
            subtitulo="Álbuns com mais notas de padrinhos."
            albuns={albuns}
            listar={listarMaisVotados}
            empty="Ainda sem votos de padrinhos."
            valor="votos"
          />
          <AlbumMetricBlock
            titulo="Maior briga"
            subtitulo={`Maior distância entre podcast e padrinhos (${MIN_VOTOS_TOP_MEDIA}+ votos).`}
            albuns={albuns}
            listar={listarMaiorDivergencia}
            empty={`Nenhum álbum com ${MIN_VOTOS_TOP_MEDIA}+ votos para comparar.`}
            valor="divergencia"
          />
          <div className="col-span-full grid grid-cols-1 gap-4 md:grid-cols-2">
            <MediaGrupoBlock
              titulo="Álbuns com melhores médias"
              subtitulo={`Melhores notas por fonte (podcast ou padrinhos) e ano. Em padrinhos, só entram álbuns com ${MIN_VOTOS_TOP_MEDIA}+ votos.`}
              itens={albunsMedias}
              anos={anosFiltro}
              comFonte
              anoComoTags
              empty={(fonte) =>
                fonte === "podcast"
                  ? "Nenhum álbum neste recorte."
                  : `Nenhum álbum com ${MIN_VOTOS_TOP_MEDIA}+ votos neste recorte.`
              }
              detalheQtd={(qtd, fonte) =>
                fonte === "podcast"
                  ? qtd > 0
                    ? `ep. ${qtd}`
                    : "podcast"
                  : `${qtd} ${qtd === 1 ? "voto" : "votos"}`
              }
            />
            <MediaGrupoBlock
              titulo="Bandas com melhores médias"
              subtitulo={`Média por banda conforme a fonte (podcast ou padrinhos). Em padrinhos, só entram álbuns com ${MIN_VOTOS_TOP_MEDIA}+ votos.`}
              itens={bandasMedias}
              comFonte
              comAno={false}
              empty={(fonte) =>
                fonte === "podcast"
                  ? "Nenhuma banda neste recorte."
                  : `Nenhuma banda com álbum de ${MIN_VOTOS_TOP_MEDIA}+ votos neste recorte.`
              }
              detalheQtd={(qtd) =>
                `${qtd} ${qtd === 1 ? "álbum" : "álbuns"}`
              }
            />
          </div>
          <ContagemBlock
            titulo="Bandas com mais podcasts"
            itens={bandas}
            empty="Sem dados de bandas."
            filtro="banda"
          />
          <ContagemBlock
            titulo="Gêneros com mais podcasts"
            itens={generos}
            empty="Ainda sem gêneros — rode o sync para enriquecer via Deezer."
            filtro="genero"
          />
          <ContagemBlock
            titulo="Anos com mais podcasts"
            itens={anos}
            empty="Ainda sem anos — o sync grava o lançamento mais antigo (não remaster)."
            filtro="ano"
          />
          <PadrinhoBlock
            titulo="Padrinhos com mais notas"
            subtitulo="Quem mais votou no catálogo."
            itens={padrinhos.mais_notas}
            empty="Ainda sem votos de padrinhos."
            valor="qtd"
          />
          <PadrinhoBlock
            titulo="Padrinhos com maiores notas"
            subtitulo={`Média geral acima de 7,0 (mín. ${MIN_NOTAS_MEDIA_PADRINHO} notas).`}
            itens={padrinhos.maiores_medias}
            empty={`Nenhum padrinho com ${MIN_NOTAS_MEDIA_PADRINHO}+ notas e média acima de 7,0.`}
            valor="media"
          />
          <PadrinhoBlock
            titulo="Padrinhos com menores notas"
            subtitulo={`Média geral abaixo de 6,9 (mín. ${MIN_NOTAS_MEDIA_PADRINHO} notas).`}
            itens={padrinhos.menores_medias}
            empty={`Nenhum padrinho com ${MIN_NOTAS_MEDIA_PADRINHO}+ notas e média abaixo de 6,9.`}
            valor="media"
          />
        </div>
      )}
    </div>
  );
}
