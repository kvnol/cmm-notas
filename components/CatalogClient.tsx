"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { trackFilter, trackSearch } from "@/lib/analytics";
import { CATALOG_SCROLL_KEY } from "@/lib/catalog-url";
import {
  FACETAS_VAZIAS,
  opcoesComAtual,
  tituloCatalogo,
  type FacetasCatalogo,
} from "@/lib/catalogo-facetas";
import { PAGE_SHELL } from "@/lib/page-shell";
import type { AlbumStats } from "@/lib/types";
import { AlbumCard } from "./AlbumCard";
import { AlbumCardSkeleton, CatalogGridSkeleton } from "./Skeleton";

type Props = {
  inicial: {
    albuns: AlbumStats[];
    total: number;
    tem_mais: boolean;
  };
  facetas?: FacetasCatalogo;
  autenticado?: boolean;
  /** Faixas de descoberta — só com filtros padrão (nunca abaixo do infinite scroll). */
  antesDaGrade?: ReactNode;
};

type Filtros = {
  busca: string;
  banda: string;
  genero: string;
  ano: string;
  notaMin: string;
  notaMax: string;
  filtroNota: "podcast" | "padrinhos";
  semNota: boolean;
};

const ORDENS = [
  { value: "recentes", label: "Mais recentes" },
  { value: "podcast", label: "Nota do podcast" },
  { value: "padrinhos", label: "Nota dos padrinhos" },
  { value: "votos", label: "Mais notas dos padrinhos" },
  { value: "comentarios", label: "Mais comentários" },
  { value: "az", label: "A–Z" },
] as const;

const FILTROS_VAZIOS: Filtros = {
  busca: "",
  banda: "",
  genero: "",
  ano: "",
  notaMin: "",
  notaMax: "",
  filtroNota: "podcast",
  semNota: false,
};

function filtrosPadrao(f: Filtros, ordem: string) {
  return (
    !f.busca.trim() &&
    !f.banda.trim() &&
    !f.genero.trim() &&
    !f.ano &&
    ordem === "recentes" &&
    !f.notaMin &&
    !f.notaMax &&
    f.filtroNota === "podcast" &&
    !f.semNota
  );
}

function contarFiltros(f: Filtros) {
  return (
    (f.banda.trim() ? 1 : 0) +
    (f.genero.trim() ? 1 : 0) +
    (f.ano.trim() ? 1 : 0) +
    (f.notaMin ? 1 : 0) +
    (f.notaMax ? 1 : 0) +
    (f.filtroNota !== "podcast" ? 1 : 0) +
    (f.semNota ? 1 : 0)
  );
}

function lerUrl(sp: URLSearchParams): {
  filtros: Filtros;
  ordem: string;
  pagina: number;
} {
  const pag = Number(sp.get("pagina") ?? "1");
  return {
    filtros: {
      busca: sp.get("busca") ?? "",
      banda: sp.get("banda") ?? "",
      genero: sp.get("genero") ?? "",
      ano: sp.get("ano") ?? "",
      notaMin: sp.get("nota_min") ?? "",
      notaMax: sp.get("nota_max") ?? "",
      filtroNota: (sp.get("filtro_nota") === "padrinhos"
        ? "padrinhos"
        : "podcast") as "podcast" | "padrinhos",
      semNota: sp.get("sem_nota") === "1",
    },
    ordem: sp.get("ordem") ?? "recentes",
    pagina: Number.isFinite(pag) && pag >= 1 ? Math.floor(pag) : 1,
  };
}

function qsDe(filtros: Filtros, ordem: string, pagina = 1) {
  const params = new URLSearchParams();
  if (filtros.busca.trim()) params.set("busca", filtros.busca.trim());
  if (filtros.banda.trim()) params.set("banda", filtros.banda.trim());
  if (filtros.genero.trim()) params.set("genero", filtros.genero.trim());
  if (filtros.ano.trim()) params.set("ano", filtros.ano.trim());
  if (ordem !== "recentes") params.set("ordem", ordem);
  if (filtros.notaMin) params.set("nota_min", filtros.notaMin);
  if (filtros.notaMax) params.set("nota_max", filtros.notaMax);
  if (filtros.filtroNota !== "podcast") {
    params.set("filtro_nota", filtros.filtroNota);
  }
  if (filtros.semNota) params.set("sem_nota", "1");
  if (pagina > 1) params.set("pagina", String(pagina));
  return params.toString();
}

function restaurarScroll() {
  try {
    const raw = sessionStorage.getItem(CATALOG_SCROLL_KEY);
    if (raw == null) return;
    sessionStorage.removeItem(CATALOG_SCROLL_KEY);
    const y = Number(raw);
    if (!Number.isFinite(y) || y <= 0) return;
    requestAnimationFrame(() => {
      window.scrollTo(0, y);
    });
  } catch {
    /* ignore */
  }
}

export function CatalogClient({
  inicial,
  facetas: facetasIniciais = FACETAS_VAZIAS,
  autenticado = false,
  antesDaGrade,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlInicial = lerUrl(searchParams);
  const veioComFiltro = !filtrosPadrao(urlInicial.filtros, urlInicial.ordem);
  const precisaRestaurar =
    veioComFiltro || urlInicial.pagina > 1;

  const [draft, setDraft] = useState<Filtros>(urlInicial.filtros);
  const [applied, setApplied] = useState<Filtros>(urlInicial.filtros);
  const [ordem, setOrdem] = useState(urlInicial.ordem);
  const [albuns, setAlbuns] = useState(
    precisaRestaurar ? [] : inicial.albuns
  );
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(
    precisaRestaurar ? false : inicial.tem_mais
  );
  const [total, setTotal] = useState(precisaRestaurar ? 0 : inicial.total);
  const [carregando, setCarregando] = useState(precisaRestaurar);
  const [erro, setErro] = useState<string | null>(null);
  const [modalFiltros, setModalFiltros] = useState(false);
  const [filtrando, setFiltrando] = useState(false);
  const [facetas, setFacetas] = useState<FacetasCatalogo>(facetasIniciais);
  const [, startTransition] = useTransition();
  const pulouInicial = useRef(
    !precisaRestaurar && inicial.albuns.length > 0
  );
  const qtdAtual = useRef(precisaRestaurar ? 0 : inicial.albuns.length);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const carregandoRef = useRef(false);
  const temMaisRef = useRef(precisaRestaurar ? false : inicial.tem_mais);
  const paginaRef = useRef(1);
  const lastWrittenQs = useRef<string | null>(searchParams.toString());
  const pularFetchApplied = useRef(false);
  const paginaAlvoUrl = useRef(urlInicial.pagina);
  const fetchGen = useRef(0);
  const appliedRef = useRef(applied);
  const ordemRef = useRef(ordem);
  qtdAtual.current = albuns.length;
  carregandoRef.current = carregando;
  temMaisRef.current = temMais;
  paginaRef.current = pagina;
  appliedRef.current = applied;
  ordemRef.current = ordem;

  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      fetchGen.current += 1;
    };
  }, []);

  const escreverUrl = useCallback(
    (filtros: Filtros, ord: string, pag = 1) => {
      if (!vivo.current) return;
      if (typeof window !== "undefined" && window.location.pathname !== "/") {
        return;
      }
      const qs = qsDe(filtros, ord, pag);
      if (qs === lastWrittenQs.current) return;
      lastWrittenQs.current = qs;
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    },
    [router]
  );

  // URL externa (ex.: ranking / voltar do álbum) → aplica de imediato
  useEffect(() => {
    const qs = searchParams.toString();
    if (qs === lastWrittenQs.current) return;
    lastWrittenQs.current = qs;
    const next = lerUrl(searchParams);
    paginaAlvoUrl.current = next.pagina;
    setDraft(next.filtros);
    setApplied(next.filtros);
    setOrdem(next.ordem);
  }, [searchParams]);

  const montarParams = (filtros: Filtros, ord: string, pag: number) => {
    const params = new URLSearchParams({
      busca: filtros.busca,
      ordem: ord,
      pagina: String(pag),
      por_pagina: "20",
      filtro_nota: filtros.filtroNota,
    });
    if (filtros.banda.trim()) params.set("banda", filtros.banda.trim());
    if (filtros.genero.trim()) params.set("genero", filtros.genero.trim());
    if (filtros.ano.trim()) params.set("ano", filtros.ano.trim());
    if (filtros.notaMin) params.set("nota_min", filtros.notaMin);
    if (filtros.notaMax) params.set("nota_max", filtros.notaMax);
    if (filtros.semNota) params.set("sem_nota", "1");
    return params;
  };

  const carregar = useCallback(
    async (
      pag: number,
      append: boolean,
      filtros: Filtros,
      ord: string,
      opts?: { imediato?: boolean; ate?: number }
    ) => {
      if (append && carregandoRef.current) return;
      const gen = append ? fetchGen.current : ++fetchGen.current;
      setCarregando(true);
      carregandoRef.current = true;
      setErro(null);
      try {
        const ate = opts?.ate && opts.ate > 1 ? opts.ate : pag;
        const paginas = append
          ? [pag]
          : Array.from({ length: ate }, (_, i) => i + 1);

        const respostas = await Promise.all(
          paginas.map(async (p) => {
            const res = await fetch(
              `/api/albuns?${montarParams(filtros, ord, p)}`
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.erro ?? "Erro ao carregar.");
            return data as {
              albuns: AlbumStats[];
              tem_mais: boolean;
              total: number;
              aviso?: string;
            };
          })
        );

        // Resposta antiga (busca digitando rápido) — ignora
        if (!vivo.current) return;
        if (!append && gen !== fetchGen.current) return;

        const lista = respostas.flatMap((r) => r.albuns ?? []);
        const ultima = respostas[respostas.length - 1];
        const pagFinal = append ? pag : ate;
        const temMaisProx = Boolean(ultima?.tem_mais);

        if (
          !append &&
          lista.length === 0 &&
          qtdAtual.current > 0 &&
          filtrosPadrao(filtros, ord)
        ) {
          if (ultima?.aviso) setErro(ultima.aviso);
          return;
        }

        // Refs sincronos antes de liberar o observer — evita pedir a mesma
        // página de novo enquanto o startTransition ainda não re-renderizou.
        paginaRef.current = pagFinal;
        temMaisRef.current = temMaisProx;

        const aplicarEstado = () => {
          setAlbuns((prev) => {
            if (!append) return lista;
            const vistos = new Set(prev.map((a) => a.id));
            const novos = lista.filter((a) => !vistos.has(a.id));
            return novos.length ? [...prev, ...novos] : prev;
          });
          setTemMais(temMaisProx);
          setTotal(Number(ultima?.total) || 0);
          setPagina(pagFinal);
          escreverUrl(filtros, ord, pagFinal);
          if (ultima?.aviso) setErro(ultima.aviso);
        };

        // Append precisa ser imediato: skeleton some e o sentinel reaparece
        // no mesmo frame — com transition a página antiga era pedida de novo.
        if (opts?.imediato || append) aplicarEstado();
        else startTransition(aplicarEstado);

        if (!append) {
          // Deixa a lista pintar e restaura scroll (volta do álbum)
          requestAnimationFrame(() => restaurarScroll());
        }
      } catch (e) {
        if (!vivo.current) return;
        if (!append && gen !== fetchGen.current) return;
        setErro(e instanceof Error ? e.message : "Erro ao carregar álbuns.");
        throw e;
      } finally {
        if (append || gen === fetchGen.current) {
          setCarregando(false);
          carregandoRef.current = false;
        }
      }
    },
    [escreverUrl]
  );

  // Só refetch automático para ordenação / filtros já aplicados / URL externa
  useEffect(() => {
    if (pularFetchApplied.current) {
      pularFetchApplied.current = false;
      escreverUrl(applied, ordem, paginaRef.current);
      return;
    }
    if (pulouInicial.current && filtrosPadrao(applied, ordem)) {
      pulouInicial.current = false;
      return;
    }
    pulouInicial.current = false;
    const ate = paginaAlvoUrl.current;
    paginaAlvoUrl.current = 1;
    void carregar(1, false, applied, ordem, {
      ate: ate > 1 ? ate : undefined,
    }).catch(() => {});
  }, [applied, ordem, carregar, escreverUrl]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visivel = entries.some((e) => e.isIntersecting);
        if (!visivel) return;
        if (!temMaisRef.current || carregandoRef.current) return;
        void carregar(paginaRef.current + 1, true, applied, ordem).catch(
          () => {}
        );
      },
      { root: null, rootMargin: "320px 0px", threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [carregar, temMais, albuns.length, applied, ordem]);

  useEffect(() => {
    if (!modalFiltros || filtrando) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDraft(applied);
        setModalFiltros(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalFiltros, applied, filtrando]);

  const qtdFiltros = contarFiltros(applied);

  const catalogQs = qsDe(applied, ordem, pagina);

  const aplicarFiltros = useCallback(
    async (prox: Filtros, opts?: { fecharModal?: boolean }) => {
      setFiltrando(true);
      try {
        await carregar(1, false, prox, ordemRef.current, { imediato: true });
        pularFetchApplied.current = true;
        // Mantém o que o usuário ainda está digitando; synca o resto dos filtros
        setDraft((d) => ({ ...prox, busca: d.busca }));
        setApplied(prox);
        if (opts?.fecharModal !== false) setModalFiltros(false);
        if (prox.busca.trim()) {
          trackSearch(prox.busca.trim());
        }
        trackFilter({
          ordem: ordemRef.current,
          tem_busca: Boolean(prox.busca.trim()),
          qtd_filtros: contarFiltros(prox),
          filtro_nota: prox.filtroNota,
        });
      } catch {
        // erro já exibido por carregar; mantém o modal aberto
      } finally {
        setFiltrando(false);
      }
    },
    [carregar]
  );

  // Busca ao digitar (debounce) — Enter / Filtrar continuam imediatos
  useEffect(() => {
    const busca = draft.busca;
    if (busca === appliedRef.current.busca) return;
    const t = window.setTimeout(() => {
      void aplicarFiltros(
        { ...appliedRef.current, busca },
        { fecharModal: false }
      );
    }, 320);
    return () => window.clearTimeout(t);
  }, [draft.busca, aplicarFiltros]);

  useEffect(() => {
    if (
      facetas.bandas.length > 0 ||
      facetas.generos.length > 0 ||
      facetas.anos.length > 0
    ) {
      return;
    }
    let cancelado = false;
    void fetch("/api/albuns/facetas")
      .then(async (res) => {
        const json = (await res.json()) as FacetasCatalogo;
        if (cancelado || !res.ok) return;
        setFacetas({
          bandas: Array.isArray(json.bandas) ? json.bandas : [],
          generos: Array.isArray(json.generos) ? json.generos : [],
          anos: Array.isArray(json.anos) ? json.anos : [],
        });
      })
      .catch(() => {
        /* selects ficam só com o valor atual */
      });
    return () => {
      cancelado = true;
    };
  }, [facetas.anos.length, facetas.bandas.length, facetas.generos.length]);

  const limparFiltrosDraft = () => {
    setDraft((d) => ({
      ...FILTROS_VAZIOS,
      busca: d.busca,
    }));
  };

  const abrirModal = () => {
    if (filtrando) return;
    setDraft(applied);
    setModalFiltros(true);
  };

  const fecharModalSemAplicar = () => {
    if (filtrando) return;
    setDraft(applied);
    setModalFiltros(false);
  };

  return (
    <div className={`${PAGE_SHELL} py-6`}>
      <div className="mb-6 space-y-3">
        <h1 className="font-display text-3xl tracking-wide sm:text-4xl">
          {tituloCatalogo(applied)}
        </h1>

        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void aplicarFiltros(draft);
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-cmm-muted">
            Buscar
            <input
              id="catalog-busca"
              type="search"
              value={draft.busca}
              onChange={(e) =>
                setDraft((d) => ({ ...d, busca: e.target.value }))
              }
              placeholder="Banda ou álbum"
              autoComplete="off"
              enterKeyHint="search"
              className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text placeholder:text-cmm-muted/70"
              aria-label="Buscar por banda ou álbum"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-cmm-muted">
            Ordenar
            <select
              value={ordem}
              onChange={(e) => {
                const v = e.target.value;
                setOrdem(v);
                trackFilter({
                  ordem: v,
                  tem_busca: Boolean(applied.busca.trim()),
                  qtd_filtros: contarFiltros(applied),
                  filtro_nota: applied.filtroNota,
                });
              }}
              className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
              aria-label="Ordenação"
            >
              {ORDENS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={abrirModal}
            className={`rounded border px-3 py-2 text-sm transition ${
              qtdFiltros > 0
                ? "border-cmm-red bg-cmm-red/10 text-cmm-text"
                : "border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
            }`}
            aria-haspopup="dialog"
            aria-expanded={modalFiltros}
          >
            {qtdFiltros > 0 ? `Filtros (${qtdFiltros})` : "Filtros"}
          </button>
        </form>

        <p className="text-xs text-cmm-muted">
          {total} {total === 1 ? "álbum" : "álbuns"}
          {applied.busca.trim() ? ` · busca “${applied.busca.trim()}”` : ""}
        </p>
      </div>

      {modalFiltros && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharModalSemAplicar();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="filtros-titulo"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="filtros-titulo"
                  className="font-display text-2xl tracking-wide text-cmm-text"
                >
                  Filtros
                </h2>
              </div>
              <button
                type="button"
                onClick={fecharModalSemAplicar}
                disabled={filtrando}
                className="rounded border border-cmm-border px-2 py-1 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-40"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-xs text-cmm-muted">
                Banda
                <select
                  value={draft.banda}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, banda: e.target.value }))
                  }
                  disabled={filtrando}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text disabled:opacity-60"
                  aria-label="Filtrar por banda"
                >
                  <option value="">Todas as bandas</option>
                  {opcoesComAtual(facetas.bandas, draft.banda).map((banda) => (
                    <option key={banda} value={banda}>
                      {banda}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-cmm-muted">
                Gênero
                <select
                  value={draft.genero}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, genero: e.target.value }))
                  }
                  disabled={filtrando}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text disabled:opacity-60"
                  aria-label="Filtrar por gênero"
                >
                  <option value="">Todos os gêneros</option>
                  {opcoesComAtual(facetas.generos, draft.genero).map(
                    (genero) => (
                      <option key={genero} value={genero}>
                        {genero}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="block text-xs text-cmm-muted">
                Ano
                <select
                  value={draft.ano}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, ano: e.target.value }))
                  }
                  disabled={filtrando}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text disabled:opacity-60"
                  aria-label="Filtrar por ano"
                >
                  <option value="">Todos os anos</option>
                  {opcoesComAtual(
                    facetas.anos.map(String),
                    draft.ano
                  ).map((ano) => (
                    <option key={ano} value={ano}>
                      {ano}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-cmm-muted">
                Filtrar nota por
                <select
                  value={draft.filtroNota}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      filtroNota: e.target.value as "podcast" | "padrinhos",
                    }))
                  }
                  disabled={filtrando}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text disabled:opacity-60"
                  aria-label="Campo da faixa de nota"
                >
                  <option value="podcast">Nota do podcast</option>
                  <option value="padrinhos">Nota dos padrinhos</option>
                </select>
              </label>

              <div className="flex gap-3">
                <label className="block flex-1 text-xs text-cmm-muted">
                  Nota mín.
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={draft.notaMin}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, notaMin: e.target.value }))
                    }
                    disabled={filtrando}
                    className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm disabled:opacity-60"
                    aria-label="Nota mínima"
                  />
                </label>
                <label className="block flex-1 text-xs text-cmm-muted">
                  Nota máx.
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={draft.notaMax}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, notaMax: e.target.value }))
                    }
                    disabled={filtrando}
                    className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm disabled:opacity-60"
                    aria-label="Nota máxima"
                  />
                </label>
              </div>

              {autenticado && (
                <label className="flex cursor-pointer items-start gap-3 rounded border border-cmm-border bg-cmm-bg px-3 py-3 text-sm text-cmm-text">
                  <input
                    type="checkbox"
                    checked={draft.semNota}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, semNota: e.target.checked }))
                    }
                    disabled={filtrando}
                    className="mt-0.5 accent-cmm-red"
                  />
                  <span>Só álbuns sem a minha nota</span>
                </label>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={limparFiltrosDraft}
                disabled={filtrando || contarFiltros(draft) === 0}
                className="text-sm text-cmm-muted underline hover:text-cmm-red disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
              >
                Limpar filtros
              </button>
              <button
                type="button"
                onClick={() => void aplicarFiltros(draft)}
                disabled={filtrando}
                className="inline-flex min-w-[7.5rem] items-center justify-center rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:cursor-wait disabled:opacity-80"
                aria-busy={filtrando}
              >
                {filtrando ? "Filtrando…" : "Filtrar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {erro && (
        <div
          className="mb-4 rounded border border-red-800 bg-cmm-card px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {erro}
        </div>
      )}

      {antesDaGrade && filtrosPadrao(applied, ordem) ? (
        <div className="mb-6">{antesDaGrade}</div>
      ) : null}

      {!carregando && albuns.length === 0 && (
        <div className="rounded-lg border border-dashed border-cmm-border px-6 py-16 text-center text-cmm-muted">
          Nenhum álbum encontrado.
        </div>
      )}

      {carregando && albuns.length === 0 ? (
        <CatalogGridSkeleton qtd={10} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {albuns.map((a, i) => (
            <AlbumCard
              key={a.id}
              album={a}
              catalogQs={catalogQs}
              priority={i < 4}
            />
          ))}
          {carregando &&
            albuns.length > 0 &&
            Array.from({ length: 5 }).map((_, i) => (
              <AlbumCardSkeleton key={`mais-${i}`} />
            ))}
        </div>
      )}

      <div
        ref={sentinelRef}
        className="flex min-h-12 items-center justify-center py-6"
        aria-hidden={!temMais && !carregando}
      >
        {!temMais && albuns.length > 0 && !carregando && (
          <p className="text-xs text-cmm-muted">Fim do catálogo</p>
        )}
      </div>
    </div>
  );
}
