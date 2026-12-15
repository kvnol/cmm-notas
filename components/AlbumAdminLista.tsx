"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import {
  AlbumAdminEditor,
  type AlbumEditavel,
} from "@/components/AlbumAdminEditor";

type CampoCelula =
  | "episodio"
  | "nota_podcast"
  | "ano"
  | "ativo"
  | "slug"
  | "banda"
  | "album"
  | "capa_url"
  | "capa_fonte"
  | "generos"
  | "deezer_album_id";

type CelulaAtiva = { slug: string; campo: CampoCelula };

export type OrdemAlbumAdmin =
  | "episodio"
  | "titulo"
  | "nota_podcast"
  | "ano"
  | "ativo"
  | "slug"
  | "banda"
  | "album"
  | "capa_url"
  | "capa_fonte"
  | "generos"
  | "deezer_album_id";

export type DirecaoOrdem = "asc" | "desc";

function CabecalhoOrdenavel({
  campo,
  label,
  ordem,
  dir,
  onOrdenar,
  className = "",
}: {
  campo: OrdemAlbumAdmin;
  label: string;
  ordem: OrdemAlbumAdmin;
  dir: DirecaoOrdem;
  onOrdenar: (campo: OrdemAlbumAdmin) => void;
  className?: string;
}) {
  const ativo = ordem === campo;
  return (
    <th className={`px-3 py-2 font-medium ${className}`}>
      <button
        type="button"
        onClick={() => onOrdenar(campo)}
        className={`inline-flex items-center gap-1 uppercase tracking-wide transition hover:text-cmm-red ${
          ativo ? "text-cmm-text" : "text-cmm-muted"
        }`}
        aria-label={`Ordenar por ${label}${
          ativo ? `, ${dir === "asc" ? "crescente" : "decrescente"}` : ""
        }`}
      >
        {label}
        <span className="font-normal normal-case tracking-normal" aria-hidden>
          {ativo ? (dir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );
}

function rotuloNota(nota: number | string | null | undefined): string {
  if (nota == null || nota === "") return "—";
  const n = Number(nota);
  return Number.isFinite(n) ? n.toFixed(1) : String(nota);
}

function textoGeneros(album: AlbumEditavel): string {
  if (Array.isArray(album.generos) && album.generos.length) {
    return album.generos.join(", ");
  }
  return album.genero?.trim() || "";
}

function valorExibido(album: AlbumEditavel, campo: CampoCelula): string {
  switch (campo) {
    case "episodio":
      return album.episodio == null ? "" : String(album.episodio);
    case "nota_podcast":
      return album.nota_podcast == null || album.nota_podcast === ""
        ? ""
        : String(Number(album.nota_podcast));
    case "ano":
      return album.ano == null ? "" : String(album.ano);
    case "ativo":
      return album.ativo !== false ? "ativo" : "inativo";
    case "slug":
      return album.slug;
    case "banda":
      return album.banda ?? "";
    case "album":
      return album.album ?? "";
    case "capa_url":
      return album.capa_url ?? "";
    case "capa_fonte":
      return album.capa_fonte ?? "";
    case "generos":
      return textoGeneros(album);
    case "deezer_album_id":
      return album.deezer_album_id == null
        ? ""
        : String(album.deezer_album_id);
  }
}

function rotuloCelula(album: AlbumEditavel, campo: CampoCelula): string {
  const v = valorExibido(album, campo);
  if (campo === "ativo") {
    return album.ativo !== false ? "Ativo" : "Inativo";
  }
  if (campo === "nota_podcast") return rotuloNota(album.nota_podcast);
  if (!v) return "—";
  return v;
}

function CelulaEditavel({
  album,
  campo,
  ativa,
  salvando,
  onAtivar,
  onCancelar,
  onSalvar,
  className = "",
  mono = false,
}: {
  album: AlbumEditavel;
  campo: CampoCelula;
  ativa: boolean;
  salvando: boolean;
  onAtivar: () => void;
  onCancelar: () => void;
  onSalvar: (valor: string) => void;
  className?: string;
  mono?: boolean;
}) {
  const [valor, setValor] = useState(() => valorExibido(album, campo));
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);

  useEffect(() => {
    if (ativa) {
      setValor(valorExibido(album, campo));
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [ativa, album, campo]);

  if (!ativa) {
    return (
      <button
        type="button"
        onClick={onAtivar}
        disabled={salvando}
        className={`block w-full truncate text-left hover:text-cmm-red disabled:opacity-50 ${
          mono ? "font-mono text-xs" : ""
        } ${className}`}
        title="Clique para editar"
      >
        {campo === "ativo" ? (
          album.ativo !== false ? (
            <span className="text-cmm-muted">Ativo</span>
          ) : (
            <span className="text-red-300">Inativo</span>
          )
        ) : (
          <span className={valorExibido(album, campo) ? "" : "text-cmm-muted/50"}>
            {rotuloCelula(album, campo)}
          </span>
        )}
      </button>
    );
  }

  const inputClass =
    "w-full min-w-[5rem] rounded border border-cmm-red bg-cmm-card px-2 py-1 text-sm text-cmm-text";

  if (campo === "ativo") {
    return (
      <select
        ref={(el) => {
          inputRef.current = el;
        }}
        value={valor}
        disabled={salvando}
        onChange={(e) => {
          const next = e.target.value;
          setValor(next);
          onSalvar(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancelar();
        }}
        className={inputClass}
        aria-label="Status do álbum"
      >
        <option value="ativo">Ativo</option>
        <option value="inativo">Inativo</option>
      </select>
    );
  }

  const tipo =
    campo === "episodio" ||
    campo === "ano" ||
    campo === "deezer_album_id" ||
    campo === "nota_podcast"
      ? "number"
      : campo === "capa_url"
        ? "url"
        : "text";

  return (
    <input
      ref={(el) => {
        inputRef.current = el;
      }}
      type={tipo}
      value={valor}
      disabled={salvando}
      step={campo === "nota_podcast" ? 0.1 : 1}
      min={
        campo === "nota_podcast"
          ? 0
          : campo === "ano"
            ? 1900
            : campo === "deezer_album_id"
              ? 1
              : campo === "episodio"
                ? 0
                : undefined
      }
      max={campo === "nota_podcast" ? 10 : campo === "ano" ? 2100 : undefined}
      onChange={(e) => setValor(e.target.value)}
      onBlur={() => onSalvar(valor)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onSalvar(valor);
        }
        if (e.key === "Escape") {
          e.preventDefault();
          onCancelar();
        }
      }}
      className={`${inputClass} ${mono ? "font-mono text-xs" : ""}`}
      aria-label={`Editar ${campo}`}
    />
  );
}

export function AlbumAdminLista({
  albuns,
  senha,
  slugEditando,
  onEditarTitulo,
  onFecharEdicao,
  onSaved,
  onErro,
  page,
  pageSize,
  total,
  onPageChange,
  ordem,
  dir,
  onOrdenar,
}: {
  albuns: AlbumEditavel[];
  senha: string;
  slugEditando: string | null;
  onEditarTitulo: (slug: string) => void;
  onFecharEdicao: () => void;
  onSaved: (album: AlbumEditavel, slugAnterior: string) => void;
  onErro: (mensagem: string) => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  ordem: OrdemAlbumAdmin;
  dir: DirecaoOrdem;
  onOrdenar: (campo: OrdemAlbumAdmin) => void;
}) {
  const [celula, setCelula] = useState<CelulaAtiva | null>(null);
  const [salvando, setSalvando] = useState(false);

  const totalPaginas = Math.max(1, Math.ceil(total / pageSize));
  const editandoAberto = slugEditando != null;
  const de = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const ate = Math.min(page * pageSize, total);

  async function salvarCampo(
    album: AlbumEditavel,
    campo: CampoCelula,
    valorBruto: string
  ) {
    const atual = valorExibido(album, campo);
    if (valorBruto === atual) {
      setCelula(null);
      return;
    }

    const payload: Record<string, unknown> = {
      slug: album.slug,
      episodio: album.episodio,
      banda: album.banda,
      album: album.album,
      nota_podcast: album.nota_podcast,
      capa_url: album.capa_url,
      ano: album.ano,
      generos: textoGeneros(album),
      deezer_album_id: album.deezer_album_id,
      ativo: album.ativo !== false,
      ...(senha ? { senha } : {}),
    };

    if (campo === "ativo") {
      payload.ativo = valorBruto === "ativo";
    } else if (campo === "generos") {
      payload.generos = valorBruto;
    } else if (
      campo === "episodio" ||
      campo === "ano" ||
      campo === "deezer_album_id"
    ) {
      payload[campo] = valorBruto.trim() === "" ? null : valorBruto.trim();
    } else if (campo === "capa_url" || campo === "capa_fonte") {
      payload[campo] = valorBruto.trim() === "" ? null : valorBruto.trim();
    } else if (campo === "nota_podcast") {
      payload.nota_podcast = valorBruto.trim();
    } else {
      payload[campo] = valorBruto;
    }

    // capa_fonte não vai no schema do PATCH — se editada, só via capa_url normalmente.
    // Mantemos no payload local só para campos do schema.
    const body = { ...payload };
    delete body.capa_fonte;
    if (campo === "capa_fonte") {
      setCelula(null);
      onErro("A fonte da capa é definida ao salvar a URL (Deezer/manual).");
      return;
    }

    setSalvando(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (senha) headers["x-admin-secret"] = senha;
      const res = await fetch(
        `/api/admin/albuns/${encodeURIComponent(album.slug)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify(body),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        onErro(data.erro ?? "Erro ao salvar campo.");
        return;
      }
      onSaved(data.album as AlbumEditavel, album.slug);
      setCelula(null);
    } catch {
      onErro("Erro de rede ao salvar campo.");
    } finally {
      setSalvando(false);
    }
  }

  function celulaProps(album: AlbumEditavel, campo: CampoCelula) {
    return {
      album,
      campo,
      ativa: celula?.slug === album.slug && celula.campo === campo,
      salvando,
      onAtivar: () => {
        setCelula({ slug: album.slug, campo });
      },
      onCancelar: () => setCelula(null),
      onSalvar: (valor: string) => void salvarCampo(album, campo, valor),
    };
  }

  return (
    <div className="mt-4 space-y-3">
      <div
        className={`rounded border border-cmm-border ${
          editandoAberto ? "overflow-x-hidden" : "overflow-x-auto"
        }`}
      >
        <table
          className={`w-full border-collapse text-left text-sm ${
            editandoAberto
              ? "max-w-full table-fixed"
              : "min-w-[72rem]"
          }`}
        >
          <thead>
            <tr className="border-b border-cmm-border bg-cmm-bg text-[11px]">
              <CabecalhoOrdenavel
                campo="episodio"
                label="Ep."
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
              <CabecalhoOrdenavel
                campo="titulo"
                label="Título"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[14rem]"
              />
              <CabecalhoOrdenavel
                campo="nota_podcast"
                label="Nota"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
              <CabecalhoOrdenavel
                campo="ano"
                label="Ano"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
              <CabecalhoOrdenavel
                campo="ativo"
                label="Status"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
              <CabecalhoOrdenavel
                campo="slug"
                label="Slug"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[10rem]"
              />
              <CabecalhoOrdenavel
                campo="banda"
                label="Banda"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[8rem]"
              />
              <CabecalhoOrdenavel
                campo="album"
                label="Álbum"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[8rem]"
              />
              <CabecalhoOrdenavel
                campo="capa_url"
                label="Capa URL"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[12rem]"
              />
              <CabecalhoOrdenavel
                campo="capa_fonte"
                label="Fonte capa"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
              <CabecalhoOrdenavel
                campo="generos"
                label="Gêneros"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="min-w-[10rem]"
              />
              <CabecalhoOrdenavel
                campo="deezer_album_id"
                label="Deezer ID"
                ordem={ordem}
                dir={dir}
                onOrdenar={onOrdenar}
                className="whitespace-nowrap"
              />
            </tr>
          </thead>
          <tbody>
            {albuns.length === 0 ? (
              <tr>
                <td
                  colSpan={12}
                  className="px-3 py-8 text-center text-sm text-cmm-muted"
                >
                  Nenhum álbum nesta página.
                </td>
              </tr>
            ) : (
              albuns.map((a) => {
                const editando = slugEditando === a.slug;
                return (
                  <Fragment key={a.slug}>
                    {editando ? (
                      <tr className="border-b border-cmm-border bg-cmm-bg/70">
                        <td
                          colSpan={12}
                          className="max-w-0 p-0 align-top"
                        >
                          <div className="box-border w-full max-w-full min-w-0 overflow-x-hidden p-3 sm:p-4">
                            <p className="mb-1 truncate text-xs font-medium text-cmm-muted">
                              Editando: {a.banda} — {a.album}
                            </p>
                            <AlbumAdminEditor
                              key={a.slug}
                              album={a}
                              senha={senha}
                              mostrarCapa={false}
                              onSaved={onSaved}
                              onCancel={onFecharEdicao}
                              onErro={onErro}
                            />
                          </div>
                        </td>
                      </tr>
                    ) : null}
                    <tr
                      className={`border-b border-cmm-border last:border-b-0 ${
                        editando ? "bg-cmm-red/10" : "hover:bg-cmm-bg/40"
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "episodio")} />
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <button
                          type="button"
                          onClick={() => {
                            setCelula(null);
                            onEditarTitulo(a.slug);
                          }}
                          className="text-left font-medium text-cmm-text hover:text-cmm-red"
                        >
                          {a.banda} — {a.album}
                          {editando ? (
                            <span className="ml-2 text-[10px] font-normal text-cmm-red">
                              (editando acima)
                            </span>
                          ) : null}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "nota_podcast")} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "ano")} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle">
                        <CelulaEditavel {...celulaProps(a, "ativo")} />
                      </td>
                      <td className="px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "slug")} mono />
                      </td>
                      <td className="px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "banda")} />
                      </td>
                      <td className="px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "album")} />
                      </td>
                      <td className="px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "capa_url")} mono />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-cmm-muted">
                        <span
                          className="block truncate"
                          title="Definida automaticamente ao salvar a URL"
                        >
                          {a.capa_fonte || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel {...celulaProps(a, "generos")} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 align-middle text-cmm-muted">
                        <CelulaEditavel
                          {...celulaProps(a, "deezer_album_id")}
                          mono
                        />
                      </td>
                    </tr>
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-cmm-muted">
        <p>
          {total === 0
            ? "Nenhum álbum"
            : `Mostrando ${de}–${ate} de ${total}`}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || salvando}
            onClick={() => onPageChange(page - 1)}
            className="rounded border border-cmm-border px-2.5 py-1 hover:border-cmm-red hover:text-cmm-text disabled:opacity-40"
          >
            Anterior
          </button>
          <span>
            Página {page} / {totalPaginas}
          </span>
          <button
            type="button"
            disabled={page >= totalPaginas || salvando}
            onClick={() => onPageChange(page + 1)}
            className="rounded border border-cmm-border px-2.5 py-1 hover:border-cmm-red hover:text-cmm-text disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}
