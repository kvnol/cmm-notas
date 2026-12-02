"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { AlbumStats } from "@/lib/types";
import { AlbumCard } from "./AlbumCard";

type Props = {
  inicial: {
    albuns: AlbumStats[];
    total: number;
    tem_mais: boolean;
  };
};

const ORDENS = [
  { value: "recentes", label: "Mais recentes" },
  { value: "podcast", label: "Nota do podcast" },
  { value: "padrinhos", label: "Nota dos padrinhos" },
  { value: "az", label: "A–Z" },
] as const;

function filtrosPadrao(
  busca: string,
  ordem: string,
  notaMin: string,
  notaMax: string,
  filtroNota: string
) {
  return (
    !busca.trim() &&
    ordem === "recentes" &&
    !notaMin &&
    !notaMax &&
    filtroNota === "podcast"
  );
}

export function CatalogClient({ inicial }: Props) {
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [ordem, setOrdem] = useState<string>("recentes");
  const [notaMin, setNotaMin] = useState("");
  const [notaMax, setNotaMax] = useState("");
  const [filtroNota, setFiltroNota] = useState<"podcast" | "padrinhos">(
    "podcast"
  );
  const [albuns, setAlbuns] = useState(inicial.albuns);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(inicial.tem_mais);
  const [total, setTotal] = useState(inicial.total);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const pulouInicial = useRef(inicial.albuns.length > 0);
  const qtdAtual = useRef(inicial.albuns.length);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const carregandoRef = useRef(false);
  const temMaisRef = useRef(inicial.tem_mais);
  const paginaRef = useRef(1);
  qtdAtual.current = albuns.length;
  carregandoRef.current = carregando;
  temMaisRef.current = temMais;
  paginaRef.current = pagina;

  useEffect(() => {
    const t = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const carregar = useCallback(async (pag: number, append: boolean) => {
    if (append && carregandoRef.current) return;
    setCarregando(true);
    carregandoRef.current = true;
    setErro(null);
    try {
      const params = new URLSearchParams({
        busca: buscaDebounced,
        ordem,
        pagina: String(pag),
        por_pagina: "20",
        filtro_nota: filtroNota,
      });
      if (notaMin) params.set("nota_min", notaMin);
      if (notaMax) params.set("nota_max", notaMax);

      const res = await fetch(`/api/albuns?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.erro ?? "Erro ao carregar.");

      const lista = (data.albuns ?? []) as AlbumStats[];

      // Não apaga o SSR se a API voltar vazia sem filtro ativo
      if (
        !append &&
        lista.length === 0 &&
        qtdAtual.current > 0 &&
        filtrosPadrao(buscaDebounced, ordem, notaMin, notaMax, filtroNota)
      ) {
        if (data.aviso) setErro(data.aviso);
        return;
      }

      startTransition(() => {
        setAlbuns((prev) => (append ? [...prev, ...lista] : lista));
        setTemMais(Boolean(data.tem_mais));
        setTotal(Number(data.total) || 0);
        setPagina(pag);
        if (data.aviso) setErro(data.aviso);
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar álbuns.");
    } finally {
      setCarregando(false);
      carregandoRef.current = false;
    }
  }, [buscaDebounced, ordem, notaMin, notaMax, filtroNota]);

  useEffect(() => {
    // Mantém dados do SSR na 1ª pintura; só refetch quando o usuário filtra
    if (
      pulouInicial.current &&
      filtrosPadrao(buscaDebounced, ordem, notaMin, notaMax, filtroNota)
    ) {
      pulouInicial.current = false;
      return;
    }
    pulouInicial.current = false;
    void carregar(1, false);
  }, [buscaDebounced, ordem, notaMin, notaMax, filtroNota, carregar]);

  // Infinite scroll: carrega a próxima página ao aproximar do fim
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visivel = entries.some((e) => e.isIntersecting);
        if (!visivel) return;
        if (!temMaisRef.current || carregandoRef.current) return;
        void carregar(paginaRef.current + 1, true);
      },
      { root: null, rootMargin: "320px 0px", threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [carregar, temMais, albuns.length]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 space-y-3">
        <h1 className="font-display text-3xl tracking-wide sm:text-4xl">
          Catálogo
        </h1>
        <p className="text-sm text-cmm-muted">
          Notas do podcast Crazy Metal Mind e dos padrinhos.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs text-cmm-muted">
            Buscar
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Banda ou álbum"
              className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text placeholder:text-cmm-muted/70"
              aria-label="Buscar por banda ou álbum"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-cmm-muted">
            Ordenar
            <select
              value={ordem}
              onChange={(e) => setOrdem(e.target.value)}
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

          <label className="flex flex-col gap-1 text-xs text-cmm-muted">
            Filtrar por
            <select
              value={filtroNota}
              onChange={(e) =>
                setFiltroNota(e.target.value as "podcast" | "padrinhos")
              }
              className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
              aria-label="Campo da faixa de nota"
            >
              <option value="podcast">Nota do podcast</option>
              <option value="padrinhos">Nota dos padrinhos</option>
            </select>
          </label>

          <div className="flex gap-2">
            <label className="flex flex-col gap-1 text-xs text-cmm-muted">
              Nota mín.
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={notaMin}
                onChange={(e) => setNotaMin(e.target.value)}
                className="w-20 rounded border border-cmm-border bg-cmm-card px-2 py-2 text-sm"
                aria-label="Nota mínima"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-cmm-muted">
              Nota máx.
              <input
                type="number"
                min={0}
                max={10}
                step={0.1}
                value={notaMax}
                onChange={(e) => setNotaMax(e.target.value)}
                className="w-20 rounded border border-cmm-border bg-cmm-card px-2 py-2 text-sm"
                aria-label="Nota máxima"
              />
            </label>
          </div>
        </div>

        <p className="text-xs text-cmm-muted">
          {total} {total === 1 ? "álbum" : "álbuns"}
        </p>
      </div>

      {erro && (
        <div
          className="mb-4 rounded border border-red-800 bg-cmm-card px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {erro}
        </div>
      )}

      {!carregando && albuns.length === 0 && (
        <div className="rounded-lg border border-dashed border-cmm-border px-6 py-16 text-center text-cmm-muted">
          Nenhum álbum encontrado. Ajuste a busca ou sincronize a planilha no
          admin.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {albuns.map((a) => (
          <AlbumCard key={a.id} album={a} />
        ))}
        {carregando &&
          albuns.length === 0 &&
          Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse overflow-hidden rounded-lg border border-cmm-border bg-cmm-card"
            >
              <div className="aspect-square bg-gradient-to-br from-cmm-card to-cmm-red/20" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-1/3 rounded bg-cmm-border" />
                <div className="h-4 w-2/3 rounded bg-cmm-border" />
                <div className="h-3 w-1/2 rounded bg-cmm-border" />
              </div>
            </div>
          ))}
      </div>

      <div
        ref={sentinelRef}
        className="flex min-h-12 items-center justify-center py-6"
        aria-hidden={!temMais && !carregando}
      >
        {carregando && albuns.length > 0 && (
          <p className="text-sm text-cmm-muted" aria-live="polite">
            Carregando…
          </p>
        )}
        {!temMais && albuns.length > 0 && !carregando && (
          <p className="text-xs text-cmm-muted">Fim do catálogo</p>
        )}
      </div>
    </div>
  );
}
