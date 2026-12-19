"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlbumCastersAdmin,
  type AlbumCastersAdminHandle,
} from "@/components/AlbumCastersAdmin";
import { GenerosTagsInput } from "@/components/GenerosTagsInput";
import { mesclarGeneros } from "@/lib/enrichment";
import { gerarSlug } from "@/lib/slug";
import type {
  DadosAlbumDeezer,
  SugestaoAlbumDeezer,
} from "@/lib/deezer-album-admin";

export type AlbumEditavel = {
  slug: string;
  banda: string;
  album: string;
  episodio: number | null;
  nota_podcast: number | string;
  capa_url: string | null;
  capa_fonte: string | null;
  ano: number | null;
  genero?: string | null;
  generos: string[] | null;
  deezer_album_id: number | string | null;
  ativo: boolean;
};

type Rascunho = {
  slug: string;
  episodio: string;
  banda: string;
  album: string;
  nota_podcast: string;
  capa_url: string;
  ano: string;
  generos: string[];
  deezer_album_id: string;
  ativo: boolean;
};

const ALBUM_VAZIO: AlbumEditavel = {
  slug: "",
  banda: "",
  album: "",
  episodio: null,
  nota_podcast: "",
  capa_url: null,
  capa_fonte: null,
  ano: null,
  generos: [],
  deezer_album_id: null,
  ativo: true,
};

function paraRascunho(album: AlbumEditavel): Rascunho {
  const generos = Array.isArray(album.generos)
    ? album.generos
    : album.genero
      ? [album.genero]
      : [];
  return {
    slug: album.slug,
    episodio: album.episodio == null ? "" : String(album.episodio),
    banda: album.banda ?? "",
    album: album.album ?? "",
    nota_podcast:
      album.nota_podcast == null || album.nota_podcast === ""
        ? ""
        : String(Number(album.nota_podcast)),
    capa_url: album.capa_url ?? "",
    ano: album.ano == null ? "" : String(album.ano),
    generos,
    deezer_album_id:
      album.deezer_album_id == null ? "" : String(album.deezer_album_id),
    ativo: album.ativo !== false,
  };
}

export function AlbumAdminEditor({
  album,
  senha,
  criar = false,
  mostrarCapa = true,
  onSaved,
  onCreated,
  onCancel,
  onErro,
}: {
  album?: AlbumEditavel;
  senha: string;
  criar?: boolean;
  /** Prévia da capa (desligue na listagem estilo WordPress). */
  mostrarCapa?: boolean;
  onSaved?: (album: AlbumEditavel, slugAnterior: string) => void;
  onCreated?: (album: AlbumEditavel) => void;
  onCancel?: () => void;
  onErro: (mensagem: string) => void;
}) {
  const atual = album ?? ALBUM_VAZIO;
  const castersRef = useRef<AlbumCastersAdminHandle>(null);
  const [rascunho, setRascunho] = useState<Rascunho>(() => paraRascunho(atual));
  const [salvando, setSalvando] = useState(false);
  const [sugestoesGenero, setSugestoesGenero] = useState<string[]>([]);
  const [buscaDeezer, setBuscaDeezer] = useState("");
  const [sugestoes, setSugestoes] = useState<SugestaoAlbumDeezer[]>([]);
  const [buscandoDeezer, setBuscandoDeezer] = useState(false);
  const [avisoDeezer, setAvisoDeezer] = useState<string | null>(null);
  const [buscandoDiscogs, setBuscandoDiscogs] = useState(false);
  const [avisoDiscogs, setAvisoDiscogs] = useState<string | null>(null);
  const listaId = useId();
  const caixaDeezer = useRef<HTMLDivElement>(null);
  const slugManual = useRef(false);

  useEffect(() => {
    setRascunho(paraRascunho(atual));
    slugManual.current = false;
    setBuscaDeezer("");
    setSugestoes([]);
    setAvisoDeezer(null);
    setAvisoDiscogs(null);
    // Troca de álbum (ou remount via key=slug após rename).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reinicia ao mudar o álbum editado
  }, [atual.slug]);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (!caixaDeezer.current?.contains(e.target as Node)) setSugestoes([]);
    }
    window.addEventListener("mousedown", fora);
    return () => window.removeEventListener("mousedown", fora);
  }, []);

  useEffect(() => {
    const termo = buscaDeezer.trim();
    if (termo.length < 2) {
      setSugestoes([]);
      return;
    }
    const pareceLink = /deezer\.com\/|^\d+$/.test(termo);
    if (pareceLink) {
      setSugestoes([]);
      return;
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setBuscandoDeezer(true);
      setAvisoDeezer(null);
      try {
        const q = new URLSearchParams({ q: termo });
        if (senha) q.set("senha", senha);
        const res = await fetch(`/api/admin/deezer?${q}`, {
          signal: ctrl.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          setSugestoes([]);
          setAvisoDeezer(data.erro ?? "Não foi possível buscar no Deezer.");
          return;
        }
        const itens = (data.itens ?? []) as SugestaoAlbumDeezer[];
        setSugestoes(itens);
        if (itens.length === 0) setAvisoDeezer("Nenhum álbum encontrado no Deezer.");
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        setSugestoes([]);
        setAvisoDeezer("Não foi possível buscar no Deezer.");
      } finally {
        setBuscandoDeezer(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [buscaDeezer, senha]);

  function campo<K extends keyof Rascunho>(chave: K, valor: Rascunho[K]) {
    setRascunho((prev) => {
      const next = { ...prev, [chave]: valor };
      if (chave === "slug") slugManual.current = true;
      if (
        criar &&
        !slugManual.current &&
        (chave === "banda" || chave === "album")
      ) {
        next.slug = gerarSlug(
          chave === "banda" ? String(valor) : next.banda,
          chave === "album" ? String(valor) : next.album
        );
      }
      return next;
    });
  }

  useEffect(() => {
    let cancelado = false;
    async function carregarGeneros() {
      try {
        const q = new URLSearchParams();
        if (senha) q.set("senha", senha);
        const res = await fetch(`/api/admin/albuns/generos?${q}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelado) {
          setSugestoesGenero(
            Array.isArray(data.generos)
              ? data.generos.filter((g: unknown) => typeof g === "string")
              : []
          );
        }
      } catch {
        /* silencioso: o campo ainda funciona sem sugestões */
      }
    }
    void carregarGeneros();
    return () => {
      cancelado = true;
    };
  }, [senha]);

  function aplicarDeezer(dados: DadosAlbumDeezer) {
    setRascunho((prev) => {
      const next: Rascunho = {
        ...prev,
        banda: dados.banda,
        album: dados.album,
        ano: dados.ano == null ? prev.ano : String(dados.ano),
        generos: dados.generos.length ? dados.generos : prev.generos,
        capa_url: dados.capa_url ?? prev.capa_url,
        deezer_album_id: String(dados.deezer_album_id),
      };
      if (criar && !slugManual.current) {
        next.slug = gerarSlug(dados.banda, dados.album);
      }
      return next;
    });
    setSugestoes([]);
    setAvisoDeezer("Dados do Deezer preenchidos. Corrija o que precisar antes de salvar.");
  }

  async function trazerDeezer(ref: string) {
    const valor = ref.trim();
    if (!valor) {
      setAvisoDeezer("Informe a busca, o link ou o ID do Deezer.");
      return;
    }
    setBuscandoDeezer(true);
    setAvisoDeezer(null);
    try {
      const pareceRef = /deezer\.com\/|^\d+$/.test(valor);
      if (pareceRef) {
        const q = new URLSearchParams({ ref: valor });
        if (senha) q.set("senha", senha);
        const res = await fetch(`/api/admin/deezer?${q}`);
        const data = await res.json();
        if (!res.ok) {
          setAvisoDeezer(data.erro ?? "Álbum não encontrado no Deezer.");
          return;
        }
        aplicarDeezer(data.album as DadosAlbumDeezer);
        return;
      }

      if (sugestoes[0]) {
        await escolherSugestao(sugestoes[0]);
        return;
      }

      const q = new URLSearchParams({ q: valor });
      if (senha) q.set("senha", senha);
      const res = await fetch(`/api/admin/deezer?${q}`);
      const data = await res.json();
      if (!res.ok) {
        setAvisoDeezer(data.erro ?? "Não foi possível buscar no Deezer.");
        return;
      }
      const itens = (data.itens ?? []) as SugestaoAlbumDeezer[];
      setSugestoes(itens);
      if (itens.length === 0) {
        setAvisoDeezer("Nenhum álbum encontrado no Deezer.");
        return;
      }
      await escolherSugestao(itens[0]!);
    } catch {
      setAvisoDeezer("Não foi possível buscar no Deezer.");
    } finally {
      setBuscandoDeezer(false);
    }
  }

  async function escolherSugestao(item: SugestaoAlbumDeezer) {
    setBuscandoDeezer(true);
    setAvisoDeezer(null);
    try {
      const q = new URLSearchParams({ id: String(item.id) });
      if (senha) q.set("senha", senha);
      const res = await fetch(`/api/admin/deezer?${q}`);
      const data = await res.json();
      if (!res.ok) {
        setAvisoDeezer(data.erro ?? "Álbum não encontrado no Deezer.");
        return;
      }
      aplicarDeezer(data.album as DadosAlbumDeezer);
      setBuscaDeezer(`${item.artista} — ${item.titulo}`);
    } catch {
      setAvisoDeezer("Não foi possível buscar no Deezer.");
    } finally {
      setBuscandoDeezer(false);
    }
  }

  async function enriquecerGenerosDiscogs() {
    const banda = rascunho.banda.trim();
    const albumNome = rascunho.album.trim();
    if (!banda || !albumNome) {
      setAvisoDiscogs("Preencha banda e álbum antes de buscar no Discogs.");
      return;
    }
    setBuscandoDiscogs(true);
    setAvisoDiscogs(null);
    try {
      const q = new URLSearchParams({ banda, album: albumNome });
      if (senha) q.set("senha", senha);
      const res = await fetch(`/api/admin/albuns/discogs-generos?${q}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setAvisoDiscogs(data.erro ?? "Falha ao consultar o Discogs.");
        return;
      }
      const novos = Array.isArray(data.generos)
        ? data.generos.filter((g: unknown) => typeof g === "string")
        : [];
      if (!novos.length) {
        setAvisoDiscogs("Nenhum gênero encontrado no Discogs para este álbum.");
        return;
      }
      const merged = mesclarGeneros([novos, rascunho.generos]);
      const antes = rascunho.generos.length;
      campo("generos", merged);
      const acrescentados = merged.length - antes;
      setAvisoDiscogs(
        acrescentados > 0
          ? `Discogs: +${acrescentados} gênero(s). Revise e salve.`
          : "Discogs: tags já estavam cobertas. Nada novo para mesclar."
      );
      setSugestoesGenero((prev) => {
        const map = new Map(prev.map((g) => [g.toLowerCase(), g]));
        for (const g of novos) {
          if (!map.has(g.toLowerCase())) map.set(g.toLowerCase(), g);
        }
        return [...map.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
      });
    } catch {
      setAvisoDiscogs("Erro de rede ao consultar o Discogs.");
    } finally {
      setBuscandoDiscogs(false);
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (senha) headers["x-admin-secret"] = senha;
      const res = await fetch(
        criar
          ? "/api/admin/albuns"
          : `/api/admin/albuns/${encodeURIComponent(atual.slug)}`,
        {
          method: criar ? "POST" : "PATCH",
          headers,
          body: JSON.stringify({
            ...rascunho,
            ...(senha ? { senha } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onErro(data.erro ?? (criar ? "Erro ao cadastrar álbum." : "Erro ao salvar álbum."));
        return;
      }
      const salvos = Array.isArray((data.album as AlbumEditavel | undefined)?.generos)
        ? ((data.album as AlbumEditavel).generos ?? [])
        : rascunho.generos;
      if (salvos.length) {
        setSugestoesGenero((prev) => {
          const map = new Map(prev.map((g) => [g.toLowerCase(), g]));
          for (const g of salvos) {
            if (typeof g !== "string" || !g.trim()) continue;
            const nome = g.trim();
            if (!map.has(nome.toLowerCase())) map.set(nome.toLowerCase(), nome);
          }
          return [...map.values()].sort((a, b) =>
            a.localeCompare(b, "pt-BR")
          );
        });
      }
      const albumSalvo = data.album as AlbumEditavel;

      if (!criar && castersRef.current) {
        const slugCasters =
          typeof albumSalvo.slug === "string" && albumSalvo.slug.trim()
            ? albumSalvo.slug.trim()
            : atual.slug;
        const casters = await castersRef.current.salvar(slugCasters);
        if (!casters.ok) {
          onErro(
            casters.erro ??
              "Álbum salvo, mas falhou ao gravar as notas dos casters."
          );
          if (casters.media != null) {
            campo("nota_podcast", String(casters.media));
          }
          onSaved?.(albumSalvo, atual.slug);
          return;
        }
        if (casters.media != null) {
          albumSalvo.nota_podcast = casters.media;
          campo("nota_podcast", String(casters.media));
        }
      }

      if (criar) {
        onCreated?.(albumSalvo);
        setRascunho(paraRascunho(ALBUM_VAZIO));
        setBuscaDeezer("");
        setSugestoes([]);
        setAvisoDeezer(null);
        slugManual.current = false;
      } else {
        onSaved?.(albumSalvo, atual.slug);
      }
    } catch {
      onErro(criar ? "Erro de rede ao cadastrar álbum." : "Erro de rede ao salvar álbum.");
    } finally {
      setSalvando(false);
    }
  }

  const inputClass =
    "mt-1 w-full min-w-0 max-w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm";

  return (
    <form
      onSubmit={(e) => void salvar(e)}
      className="mt-3 max-w-full space-y-3 overflow-x-hidden"
    >
      {!criar && mostrarCapa && (
        <div className="flex gap-3">
          {rascunho.capa_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={rascunho.capa_url}
              alt=""
              className="h-16 w-16 shrink-0 rounded object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded bg-cmm-card text-[10px] text-cmm-muted">
              sem capa
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {atual.banda} — {atual.album}
              {atual.episodio != null && (
                <span className="ml-2 text-xs text-cmm-muted">
                  Ep. {atual.episodio}
                </span>
              )}
              {!atual.ativo && (
                <span className="ml-2 text-xs text-red-300">inativo</span>
              )}
            </p>
            {atual.capa_fonte && (
              <p className="text-[11px] text-cmm-muted">
                Fonte da capa: {atual.capa_fonte}
              </p>
            )}
            <Link
              href={`/album/${atual.slug}`}
              className="text-xs text-cmm-red hover:underline"
            >
              Abrir página
            </Link>
          </div>
        </div>
      )}

      {!criar && !mostrarCapa && (
        <p className="text-xs text-cmm-muted">
          <Link
            href={`/album/${atual.slug}`}
            className="text-cmm-red hover:underline"
          >
            Abrir página pública
          </Link>
          {atual.capa_fonte ? ` · capa: ${atual.capa_fonte}` : ""}
        </p>
      )}

      {criar && mostrarCapa && rascunho.capa_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={rascunho.capa_url}
          alt=""
          className="h-16 w-16 rounded object-cover"
        />
      )}

      <div ref={caixaDeezer} className="relative min-w-0">
        <label className="block text-xs text-cmm-muted">
          Deezer
          <div className="mt-1 flex min-w-0 flex-col gap-2 sm:flex-row">
            <input
              value={buscaDeezer}
              onChange={(e) => setBuscaDeezer(e.target.value)}
              placeholder="Busque artista e álbum, ou cole o link / ID"
              className="min-w-0 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm"
              aria-label="Buscar álbum no Deezer"
              aria-controls={listaId}
              autoComplete="off"
            />
            <button
              type="button"
              disabled={buscandoDeezer}
              onClick={() =>
                void trazerDeezer(
                  buscaDeezer.trim() || rascunho.deezer_album_id
                )
              }
              className="shrink-0 rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
            >
              {buscandoDeezer ? "Buscando…" : "Trazer do Deezer"}
            </button>
          </div>
        </label>
        {avisoDeezer && (
          <p className="mt-1 text-xs text-cmm-muted">{avisoDeezer}</p>
        )}
        {sugestoes.length > 0 && (
          <ul
            id={listaId}
            role="listbox"
            className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-cmm-border bg-cmm-card shadow-red-glow"
          >
            {sugestoes.map((item) => (
              <li key={item.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm text-cmm-text hover:bg-cmm-bg"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void escolherSugestao(item)}
                >
                  {item.capa ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.capa}
                      alt=""
                      className="h-8 w-8 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="h-8 w-8 shrink-0 rounded bg-cmm-bg" />
                  )}
                  <span className="min-w-0 truncate">
                    {item.artista} — {item.titulo}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-xs text-cmm-muted">
          Banda
          <input
            value={rascunho.banda}
            onChange={(e) => campo("banda", e.target.value)}
            className={inputClass}
            required
          />
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted">
          Álbum
          <input
            value={rascunho.album}
            onChange={(e) => campo("album", e.target.value)}
            className={inputClass}
            required
          />
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted sm:col-span-2">
          Slug
          <input
            value={rascunho.slug}
            onChange={(e) => campo("slug", e.target.value)}
            className={inputClass}
            required={!criar}
            placeholder={criar ? "Gerado a partir da banda e do álbum" : undefined}
          />
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted">
          Episódio
          <input
            type="number"
            min={0}
            step={1}
            value={rascunho.episodio}
            onChange={(e) => campo("episodio", e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted">
          Nota do podcast
          <input
            type="number"
            min={0}
            max={10}
            step={0.1}
            value={rascunho.nota_podcast}
            onChange={(e) => campo("nota_podcast", e.target.value)}
            className={inputClass}
            required
          />
          {!criar ? (
            <span className="mt-0.5 block text-[10px] text-cmm-muted">
              Com casters abaixo, a média deles sobrescreve este campo ao
              salvar o álbum.
            </span>
          ) : null}
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted">
          Ano
          <input
            type="number"
            min={1900}
            max={2100}
            step={1}
            value={rascunho.ano}
            onChange={(e) => campo("ano", e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block min-w-0 text-xs text-cmm-muted">
          ID do álbum no Deezer
          <input
            type="number"
            min={1}
            step={1}
            value={rascunho.deezer_album_id}
            onChange={(e) => campo("deezer_album_id", e.target.value)}
            className={inputClass}
          />
        </label>
        <div className="relative block min-w-0 text-xs text-cmm-muted sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="block">Gêneros</span>
            <button
              type="button"
              disabled={salvando || buscandoDiscogs}
              onClick={() => void enriquecerGenerosDiscogs()}
              className="rounded border border-cmm-border px-2 py-1 text-[11px] text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
            >
              {buscandoDiscogs
                ? "Buscando Discogs…"
                : "Enriquecer com Discogs"}
            </button>
          </div>
          <GenerosTagsInput
            value={rascunho.generos}
            onChange={(generos) => campo("generos", generos)}
            sugestoes={sugestoesGenero}
            disabled={salvando || buscandoDiscogs}
          />
          {avisoDiscogs && (
            <p className="mt-1 text-[11px] text-cmm-muted" role="status">
              {avisoDiscogs}
            </p>
          )}
        </div>
        <label className="block min-w-0 text-xs text-cmm-muted sm:col-span-2">
          URL da capa
          <input
            type="url"
            value={rascunho.capa_url}
            onChange={(e) => campo("capa_url", e.target.value)}
            placeholder="https://…"
            className={inputClass}
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm text-cmm-muted">
        <input
          type="checkbox"
          checked={rascunho.ativo}
          onChange={(e) => campo("ativo", e.target.checked)}
        />
        Álbum ativo no catálogo
      </label>

      {!criar && rascunho.slug ? (
        <AlbumCastersAdmin
          ref={castersRef}
          slug={atual.slug}
          senha={senha}
          disabled={salvando}
          onErro={onErro}
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={salvando}
          className="rounded bg-cmm-red-solid px-3 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {salvando ? "Salvando…" : criar ? "Cadastrar álbum" : "Salvar álbum"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
          >
            Cancelar
          </button>
        )}
        {rascunho.capa_url && (
          <button
            type="button"
            onClick={() => campo("capa_url", "")}
            className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
          >
            Limpar capa
          </button>
        )}
      </div>
    </form>
  );
}
