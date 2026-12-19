"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { catalogHref } from "@/lib/catalog-url";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import {
  contar,
  distanciaPodcastPadrinhos,
  listarAlbunsMelhoresMedias,
  listarAnosDisponiveis,
  listarBandasMelhoresMedias,
  listarGenerosDisponiveis,
  listarMaiorDivergencia,
  listarMaisVotados,
  listarMediasBaixas,
  listarNota10,
  listarQuase10,
  listarTopMediaPadrinhos,
  type AlbumRanking,
  type ContagemItem,
  type FonteNota,
  type MediaGrupoRanking,
  type PadrinhoRanking,
  type RankingPadrinhos,
} from "@/lib/ranking";
import { PAGE_SHELL } from "@/lib/page-shell";
import {
  anoInicialRanking,
  fonteInicialRanking,
  generoInicialRanking,
  gravarFiltroRanking,
  gravarRankingCache,
  lerRankingCache,
} from "@/lib/ranking-cliente";
import { CapaImage } from "./CapaImage";
import { Select } from "./Select";
import { RankingSkeleton } from "./Skeleton";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const PADRINHOS_VAZIO: RankingPadrinhos = {
  mais_notas: [],
  maiores_medias: [],
  menores_medias: [],
};

const PAGE_SIZE = 10;
const HIGHLIGHT_MS = 3500;

export type RankingDestaque = {
  rk: "geral" | "ano" | "genero";
  album: string;
  ano: number | null;
  genero: string | null;
};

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
    <div
      className="mt-2 flex gap-1 border-b border-cmm-border px-4"
      role="tablist"
      aria-label="Fonte da nota"
    >
      {FONTES.map((f) => {
        const ativa = fonte === f.value;
        return (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={ativa}
            onClick={() => onChange(f.value)}
            className={`-mb-px border-b-2 px-2.5 pb-2 text-sm transition ${
              ativa
                ? "border-cmm-red text-cmm-text"
                : "border-transparent text-cmm-muted hover:text-cmm-text"
            }`}
          >
            {f.label}
          </button>
        );
      })}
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
    <label className="mt-2 flex items-center gap-2 px-4 text-xs text-cmm-muted">
      Ano
      <Select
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
      </Select>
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
    <div
      className="mt-2 bg-black/20 py-2"
      role="group"
      aria-label="Filtrar por ano"
    >
      <div className="flex gap-1.5 overflow-x-auto px-4">
        {anosAsc.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => onChange(a)}
            className={`shrink-0 rounded px-3 py-1.5 text-sm transition ${
              ano === a
                ? "bg-cmm-red-solid text-white"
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

/** Tags horizontais de gênero (A–Z). */
function GeneroTagsFiltro({
  generos,
  genero,
  onChange,
}: {
  generos: string[];
  genero: string | null;
  onChange: (genero: string) => void;
}) {
  if (generos.length === 0) return null;

  return (
    <div
      className="mt-2 bg-black/20 py-2"
      role="group"
      aria-label="Filtrar por gênero"
    >
      <div className="flex gap-1.5 overflow-x-auto px-4">
        {generos.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => onChange(g)}
            className={`shrink-0 rounded px-3 py-1.5 text-sm transition ${
              genero === g
                ? "bg-cmm-red-solid text-white"
                : "border border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
            }`}
            aria-pressed={genero === g}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}

function limparQueryDestaque() {
  try {
    const url = new URL(window.location.href);
    let mudou = false;
    for (const k of ["rk", "ano", "genero", "album"] as const) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        mudou = true;
      }
    }
    if (mudou) {
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }
  } catch {
    /* */
  }
}

function useDestaqueScroll(
  sectionId: string | undefined,
  destacarSlug: string | null | undefined,
  pronto: boolean
) {
  const [ativo, setAtivo] = useState(Boolean(destacarSlug));

  useEffect(() => {
    if (!destacarSlug || !pronto) return;
    setAtivo(true);
    const tScroll = window.setTimeout(() => {
      document
        .getElementById(sectionId ?? "")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      document
        .getElementById(`ranking-row-${destacarSlug}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    const tOff = window.setTimeout(() => setAtivo(false), HIGHLIGHT_MS);
    limparQueryDestaque();
    return () => {
      window.clearTimeout(tScroll);
      window.clearTimeout(tOff);
    };
  }, [destacarSlug, pronto, sectionId]);

  return ativo && Boolean(destacarSlug);
}

function useInfiniteSlice<T>(
  itens: T[],
  pageSize = PAGE_SIZE,
  ensureIndex: number | null = null
) {
  const [visiveis, setVisiveis] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const minimo =
      ensureIndex != null ? Math.max(pageSize, ensureIndex + 1) : pageSize;
    setVisiveis(minimo);
  }, [itens, pageSize, ensureIndex]);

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
  sectionId,
}: {
  titulo: string;
  subtitulo?: string;
  filtro?: React.ReactNode;
  children: React.ReactNode;
  empty: string;
  isEmpty: boolean;
  scrollRef: React.MutableRefObject<HTMLDivElement | null>;
  sectionId?: string;
}) {
  return (
    <section
      id={sectionId}
      className="flex max-h-[480px] min-h-0 flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card"
    >
      <header className="shrink-0 py-3">
        <h2 className="px-4 font-display text-xl tracking-wide text-cmm-text sm:text-2xl">
          {titulo}
        </h2>
        {subtitulo ? (
          <p className="mt-0.5 px-4 text-xs text-cmm-muted">{subtitulo}</p>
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
  destacado,
}: {
  a: AlbumRanking;
  fonte?: FonteNota;
  rank: number;
  valorDireito?: string;
  detalhe?: string;
  destacado?: boolean;
}) {
  return (
    <li id={destacado ? `ranking-row-${a.slug}` : undefined}>
      <Link
        href={`/album/${a.slug}`}
        className={`flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80 ${
          destacado ? "ranking-album-hl" : ""
        }`}
      >
        <span className="shrink-0 font-display text-base text-cmm-muted">
          {rank}
        </span>
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cmm-bg">
          {a.capa_url ? (
            <CapaImage
              src={a.capa_url}
              alt=""
              fill
              lado={250}
              className="object-cover"
              sizes="40px"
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
                  <span className="shrink-0 font-display text-base text-cmm-muted">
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
  subtitulo?: string;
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
              <span className="shrink-0 font-display text-base text-cmm-muted">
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
  subtitulo?: string;
  albuns: AlbumRanking[];
  listar: (albuns: AlbumRanking[], fonte: FonteNota) => AlbumRanking[];
}) {
  const [fonte, setFonte] = useState<FonteNota>(() =>
    fonteInicialRanking(titulo)
  );
  const filtrados = useMemo(
    () => listar(albuns, fonte),
    [albuns, fonte, listar]
  );
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(filtrados);

  useEffect(() => {
    gravarFiltroRanking(titulo, { fonte });
  }, [titulo, fonte]);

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
  generos = [],
  empty,
  detalheQtd,
  comFonte = false,
  comAno = true,
  anoComoTags = false,
  generoComoTags = false,
  initialAno = null,
  initialGenero = null,
  initialFonte,
  destacarSlug = null,
  sectionId,
}: {
  titulo: string;
  subtitulo?: string;
  itens: (
    dim: number | string | null,
    fonte: FonteNota
  ) => MediaGrupoRanking[];
  anos?: number[];
  generos?: string[];
  empty: string | ((fonte: FonteNota) => string);
  detalheQtd: (qtd: number, fonte: FonteNota) => string;
  /** Exibe filtro podcast / padrinhos (ex.: médias de bandas). */
  comFonte?: boolean;
  /** Filtro por ano (select ou tags). */
  comAno?: boolean;
  /** Tags horizontais de ano (crescente); seleciona o mais antigo por padrão. */
  anoComoTags?: boolean;
  /** Tags horizontais de gênero (A–Z). */
  generoComoTags?: boolean;
  initialAno?: number | null;
  initialGenero?: string | null;
  initialFonte?: FonteNota;
  destacarSlug?: string | null;
  sectionId?: string;
}) {
  const [ano, setAno] = useState<number | null>(() =>
    anoInicialRanking(titulo, initialAno)
  );
  const [genero, setGenero] = useState<string | null>(() =>
    generoInicialRanking(titulo, initialGenero)
  );
  const [fonte, setFonte] = useState<FonteNota>(() =>
    fonteInicialRanking(titulo, initialFonte)
  );
  const anosAsc = useMemo(
    () => [...anos].sort((a, b) => a - b),
    [anos]
  );

  useEffect(() => {
    gravarFiltroRanking(titulo, {
      fonte,
      ano: comAno ? ano : undefined,
      genero: generoComoTags ? genero : undefined,
    });
  }, [titulo, fonte, ano, genero, comAno, generoComoTags]);

  useEffect(() => {
    if (!comAno || !anoComoTags || anosAsc.length === 0) return;
    if (ano != null && anosAsc.includes(ano)) return;
    if (initialAno != null && anosAsc.includes(initialAno)) {
      setAno(initialAno);
      return;
    }
    setAno(anosAsc[0]!);
  }, [comAno, anoComoTags, anosAsc, ano, initialAno]);

  useEffect(() => {
    if (!generoComoTags || generos.length === 0) return;
    if (genero != null && generos.includes(genero)) return;
    if (initialGenero != null && generos.includes(initialGenero)) {
      setGenero(initialGenero);
      return;
    }
    setGenero(generos[0]!);
  }, [generoComoTags, generos, genero, initialGenero]);

  const aguardandoAno =
    comAno && anoComoTags && (ano == null || anosAsc.length === 0);
  const aguardandoGenero =
    generoComoTags && (genero == null || generos.length === 0);
  const aguardando = aguardandoAno || aguardandoGenero;

  const filtrados = useMemo(() => {
    if (aguardando) return [];
    if (generoComoTags) return itens(genero, fonte);
    return itens(comAno ? ano : null, fonte);
  }, [itens, ano, genero, fonte, aguardando, comAno, generoComoTags]);

  const ensureIndex = useMemo(() => {
    if (!destacarSlug) return null;
    const idx = filtrados.findIndex((x) => x.slug === destacarSlug);
    return idx >= 0 ? idx : null;
  }, [filtrados, destacarSlug]);

  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(
    filtrados,
    PAGE_SIZE,
    ensureIndex
  );
  const destaqueAtivo = useDestaqueScroll(
    sectionId,
    destacarSlug,
    !aguardando && filtrados.length > 0
  );
  const emptyMsg = typeof empty === "function" ? empty(fonte) : empty;
  const temFiltro = comFonte || comAno || generoComoTags;

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      sectionId={sectionId}
      filtro={
        temFiltro ? (
          <div className="space-y-1">
            {comFonte ? (
              <FonteFiltro fonte={fonte} onChange={setFonte} />
            ) : null}
            {generoComoTags ? (
              <GeneroTagsFiltro
                generos={generos}
                genero={genero}
                onChange={setGenero}
              />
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
      isEmpty={!aguardando && filtrados.length === 0}
      scrollRef={scrollRef}
    >
      <ol className="space-y-0.5">
        {slice.map((item, i) => {
          const ehAlvo =
            destaqueAtivo &&
            Boolean(destacarSlug) &&
            item.slug === destacarSlug;
          const corpo = (
            <>
              <span className="shrink-0 font-display text-base text-cmm-muted">
                {i + 1}
              </span>
              {item.slug ? (
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-cmm-bg">
                  {item.capa_url ? (
                    <CapaImage
                      src={item.capa_url}
                      alt=""
                      fill
                      lado={250}
                      className="object-cover"
                      sizes="40px"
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
            <li
              key={item.chave}
              id={ehAlvo && item.slug ? `ranking-row-${item.slug}` : undefined}
            >
              {item.slug ? (
                <Link
                  href={`/album/${item.slug}`}
                  className={`flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-cmm-bg/80 ${
                    ehAlvo ? "ranking-album-hl" : ""
                  }`}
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
  destacarSlug = null,
  sectionId,
}: {
  titulo: string;
  subtitulo?: string;
  albuns: AlbumRanking[];
  listar: (albuns: AlbumRanking[]) => AlbumRanking[];
  empty: string;
  valor: "media" | "votos" | "divergencia";
  destacarSlug?: string | null;
  sectionId?: string;
}) {
  const filtrados = useMemo(() => listar(albuns), [albuns, listar]);
  const ensureIndex = useMemo(() => {
    if (!destacarSlug) return null;
    const idx = filtrados.findIndex((a) => a.slug === destacarSlug);
    return idx >= 0 ? idx : null;
  }, [filtrados, destacarSlug]);
  const { slice, temMais, scrollRef, sentinelRef } = useInfiniteSlice(
    filtrados,
    PAGE_SIZE,
    ensureIndex
  );
  const destaqueAtivo = useDestaqueScroll(
    sectionId,
    destacarSlug,
    filtrados.length > 0
  );

  return (
    <BlockShell
      titulo={titulo}
      subtitulo={subtitulo}
      empty={empty}
      isEmpty={filtrados.length === 0}
      scrollRef={scrollRef}
      sectionId={sectionId}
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
          const destacado =
            destaqueAtivo && Boolean(destacarSlug) && a.slug === destacarSlug;

          if (valor === "votos") {
            return (
              <AlbumRow
                key={a.id}
                a={a}
                rank={i + 1}
                valorDireito={String(votos)}
                detalhe={media != null ? `média ${media}` : undefined}
                destacado={destacado}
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
                destacado={destacado}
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
              destacado={destacado}
            />
          );
        })}
      </ol>
      {temMais ? <div ref={sentinelRef} className="h-4" aria-hidden /> : null}
    </BlockShell>
  );
}

export function RankingClient({
  destaque = null,
}: {
  destaque?: RankingDestaque | null;
}) {
  const [albuns, setAlbuns] = useState<AlbumRanking[]>([]);
  const [padrinhos, setPadrinhos] =
    useState<RankingPadrinhos>(PADRINHOS_VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (tinhaCache: boolean) => {
    if (!tinhaCache) {
      setCarregando(true);
      setErro(null);
    }
    try {
      const res = await fetch("/api/ranking", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Erro ao carregar ranking.");
      const albunsNovos = json.albuns ?? [];
      const padrinhosNovos = json.padrinhos ?? PADRINHOS_VAZIO;
      setAlbuns(albunsNovos);
      setPadrinhos(padrinhosNovos);
      gravarRankingCache({
        albuns: albunsNovos,
        padrinhos: padrinhosNovos,
        gerado_em: typeof json.gerado_em === "string" ? json.gerado_em : undefined,
      });
    } catch (e) {
      if (!tinhaCache) {
        setErro(e instanceof Error ? e.message : "Erro ao carregar ranking.");
      }
    } finally {
      setCarregando(false);
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
    const cache = lerRankingCache();
    if (cache) {
      setAlbuns(cache.albuns);
      setPadrinhos(cache.padrinhos);
      setCarregando(false);
    }
    void carregar(Boolean(cache));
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
  const generosFiltro = useMemo(
    () => listarGenerosDisponiveis(albuns),
    [albuns]
  );
  const bandasMedias = useCallback(
    (dim: number | string | null, fonte: FonteNota) =>
      listarBandasMelhoresMedias(
        albuns,
        typeof dim === "number" ? dim : null,
        fonte
      ),
    [albuns]
  );
  const albunsMediasAno = useCallback(
    (dim: number | string | null, fonte: FonteNota) =>
      listarAlbunsMelhoresMedias(
        albuns,
        typeof dim === "number" ? dim : null,
        fonte
      ),
    [albuns]
  );
  const albunsMediasGenero = useCallback(
    (dim: number | string | null, fonte: FonteNota) =>
      listarAlbunsMelhoresMedias(
        albuns,
        null,
        fonte,
        1,
        typeof dim === "string" ? dim : null
      ),
    [albuns]
  );
  const destaqueGeral =
    destaque?.rk === "geral" ? destaque.album : null;
  const destaqueAno = destaque?.rk === "ano" ? destaque : null;
  const destaqueGenero = destaque?.rk === "genero" ? destaque : null;

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
        Ranking
      </h1>

      {erro && (
        <p className="mt-4 text-sm text-red-300" role="alert">
          {erro}
        </p>
      )}

      {carregando && albuns.length === 0 ? (
        <RankingSkeleton />
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <AlbumBlock titulo="Nota 10" albuns={albuns} listar={listarNota10} />
          <AlbumBlock
            titulo="Quase 10"
            albuns={albuns}
            listar={listarQuase10}
          />
          <AlbumBlock
            titulo="Médias baixas"
            albuns={albuns}
            listar={listarMediasBaixas}
          />
          <AlbumMetricBlock
            titulo="Top da galera"
            subtitulo="Ranking geral (≥5 votos)"
            albuns={albuns}
            listar={listarTopMediaPadrinhos}
            empty="Nenhum álbum neste bloco."
            valor="media"
            sectionId="ranking-geral"
            destacarSlug={destaqueGeral}
          />
          <AlbumMetricBlock
            titulo="Mais votados"
            albuns={albuns}
            listar={listarMaisVotados}
            empty="Ainda sem votos."
            valor="votos"
          />
          <AlbumMetricBlock
            titulo="Maior briga"
            albuns={albuns}
            listar={listarMaiorDivergencia}
            empty="Nenhum álbum para comparar."
            valor="divergencia"
          />
          <div className="col-span-full grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <MediaGrupoBlock
              titulo="Álbuns por ano"
              subtitulo="Melhores médias no ano"
              itens={albunsMediasAno}
              anos={anosFiltro}
              comFonte
              anoComoTags
              sectionId="ranking-ano"
              initialAno={destaqueAno?.ano ?? null}
              initialFonte={destaqueAno ? "padrinhos" : undefined}
              destacarSlug={destaqueAno?.album ?? null}
              empty={() => "Nenhum álbum neste recorte."}
              detalheQtd={(qtd, fonte) =>
                fonte === "podcast"
                  ? qtd > 0
                    ? `ep. ${qtd}`
                    : "podcast"
                  : `${qtd} ${qtd === 1 ? "voto" : "votos"}`
              }
            />
            <MediaGrupoBlock
              titulo="Álbuns por gênero"
              subtitulo="Melhores médias no gênero"
              itens={albunsMediasGenero}
              generos={generosFiltro}
              comFonte
              comAno={false}
              generoComoTags
              sectionId="ranking-genero"
              initialGenero={destaqueGenero?.genero ?? null}
              initialFonte={destaqueGenero ? "padrinhos" : undefined}
              destacarSlug={destaqueGenero?.album ?? null}
              empty={() => "Nenhum álbum neste recorte."}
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
              itens={bandasMedias}
              comFonte
              comAno={false}
              empty={() => "Nenhuma banda neste recorte."}
              detalheQtd={(qtd) =>
                `${qtd} ${qtd === 1 ? "álbum" : "álbuns"}`
              }
            />
          </div>
          <ContagemBlock
            titulo="Bandas com mais podcasts"
            itens={bandas}
            empty="Sem dados."
            filtro="banda"
          />
          <ContagemBlock
            titulo="Gêneros com mais podcasts"
            itens={generos}
            empty="Sem dados."
            filtro="genero"
          />
          <ContagemBlock
            titulo="Anos com mais podcasts"
            itens={anos}
            empty="Sem dados."
            filtro="ano"
          />
          <PadrinhoBlock
            titulo="Padrinhos com mais notas"
            itens={padrinhos.mais_notas}
            empty="Ainda sem votos."
            valor="qtd"
          />
          <PadrinhoBlock
            titulo="Padrinhos com maiores notas"
            itens={padrinhos.maiores_medias}
            empty="Nenhum padrinho neste bloco."
            valor="media"
          />
          <PadrinhoBlock
            titulo="Padrinhos com menores notas"
            itens={padrinhos.menores_medias}
            empty="Nenhum padrinho neste bloco."
            valor="media"
          />
        </div>
      )}
    </div>
  );
}
