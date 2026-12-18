"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { trackTopNota } from "@/lib/analytics";
import { mutacaoPadrinho, pedirBackgroundSync } from "@/lib/offline-fila";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import type { NotaTopAutor, NotaTopResumo, TipoTop } from "@/lib/top-notas";
import { useAuthModal } from "./AuthProvider";
import { NotaCaveirinha } from "./NotaCaveirinha";
import { PadrinhoAvatar } from "./PadrinhoAvatar";
import { useToast } from "./Toast";

type Props = {
  alvoId: string;
  tipo: TipoTop;
  resumo: NotaTopResumo;
  autenticado: boolean;
  podeAvaliar: boolean;
};

const TITULO: Record<TipoTop, string> = {
  bandas: "Notas do Top 5 bandas",
  albuns: "Notas do Top 5 álbuns",
  musicas: "Notas do Top 5 músicas",
};

export function NotaTopControl({
  alvoId,
  tipo,
  resumo,
  autenticado,
  podeAvaliar,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [autores, setAutores] = useState<NotaTopAutor[]>([]);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [nota, setNota] = useState(resumo.minha ?? 7);
  const [salvando, setSalvando] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();
  const tituloId = useId();
  const campoId = useId();
  const fecharRef = useRef<HTMLButtonElement>(null);
  const temMedia = resumo.media != null;

  async function carregarLista() {
    setCarregando(true);
    setErroLista(null);
    try {
      const res = await fetch(
        `/api/padrinhos/${alvoId}/top-nota?tipo=${tipo}`
      );
      const data = await res.json();
      if (!res.ok) {
        setAutores([]);
        setErroLista(data.erro ?? "Não foi possível carregar as notas.");
        return;
      }
      setAutores(Array.isArray(data.autores) ? data.autores : []);
    } catch {
      setAutores([]);
      setErroLista("Falha de rede ao carregar as notas.");
    } finally {
      setCarregando(false);
    }
  }

  function abrir() {
    setAberto(true);
    void carregarLista();
  }

  useEffect(() => {
    if (!aberto) return;
    fecharRef.current?.focus();
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function tecla(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  async function salvar() {
    if (!autenticado) {
      setAberto(false);
      openAuth({ onSuccess: () => router.refresh() });
      return;
    }
    setSalvando(true);
    const r = await mutacaoPadrinho(`/api/padrinhos/${alvoId}/top-nota`, {
      method: "PUT",
      body: JSON.stringify({ tipo, nota }),
      label: "Salvar nota do top",
    });
    setSalvando(false);
    if (!r.ok) {
      toast(r.erro ?? "Erro ao salvar a nota.", "erro");
      return;
    }
    trackTopNota({ tipo, acao: "salvar", offline: r.offline });
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Nota guardada offline.");
      return;
    }
    toast(resumo.minha == null ? "Nota salva!" : "Nota atualizada!");
    await carregarLista();
    router.refresh();
  }

  async function remover() {
    if (!confirm("Remover sua nota deste top?")) return;
    setSalvando(true);
    const r = await mutacaoPadrinho(
      `/api/padrinhos/${alvoId}/top-nota?tipo=${tipo}`,
      {
        method: "DELETE",
        body: "{}",
        label: "Remover nota do top",
      }
    );
    setSalvando(false);
    if (!r.ok) {
      toast(r.erro ?? "Erro ao remover a nota.", "erro");
      return;
    }
    trackTopNota({ tipo, acao: "remover", offline: r.offline });
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Remoção guardada offline.");
      return;
    }
    toast("Nota removida.");
    await carregarLista();
    router.refresh();
  }

  const labelAcao = podeAvaliar
    ? resumo.minha == null
      ? "Dar nota"
      : "Alterar nota"
    : "Notas deste top";

  const mediaTexto = temMedia ? resumo.media!.toFixed(1) : "—";
  const ariaResumo =
    resumo.minha != null
      ? `${labelAcao}. Média ${mediaTexto}. Sua nota ${resumo.minha.toFixed(1)}.`
      : `${labelAcao}. Média ${mediaTexto}.`;

  return (
    <div className="mt-auto">
      <div className="border-t border-cmm-border">
      <button
        type="button"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        className="group flex w-full flex-col text-left transition hover:bg-cmm-bg/40"
        aria-label={ariaResumo}
      >
        <span className="flex w-full items-baseline justify-between gap-3 px-4 pt-3 pb-3">
          <span className="text-xs text-cmm-muted group-hover:text-cmm-red">
            {labelAcao}
          </span>
          <span className="font-display text-xl text-cmm-red">
            {temMedia ? (
              <NotaCaveirinha value={resumo.media!} />
            ) : (
              "—"
            )}
          </span>
        </span>
        {resumo.minha != null ? (
          <span className="block bg-cmm-red p-3 text-xs text-white">
            Sua nota:{" "}
            <NotaCaveirinha value={resumo.minha} className="text-inherit" />
          </span>
        ) : null}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAberto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id={tituloId}
                  className="font-display text-2xl tracking-wide text-cmm-text"
                >
                  {TITULO[tipo]}
                </h2>
                <p className="mt-1 text-sm text-cmm-muted">
                  Média{" "}
                  <span className="font-display text-lg text-cmm-red">
                    {temMedia ? (
                      <NotaCaveirinha value={resumo.media!} />
                    ) : (
                      "—"
                    )}
                  </span>
                </p>
              </div>
              <button
                ref={fecharRef}
                type="button"
                onClick={() => setAberto(false)}
                className="rounded border border-cmm-border px-2 py-1 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            <div className="mt-4">
              {carregando ? (
                <p className="text-sm text-cmm-muted">Carregando notas…</p>
              ) : erroLista ? (
                <p className="text-sm text-cmm-muted">{erroLista}</p>
              ) : autores.length === 0 ? (
                <p className="text-sm text-cmm-muted">
                  Ninguém deu nota a este top ainda.
                </p>
              ) : (
                <ul className="divide-y divide-cmm-border">
                  {autores.map((autor) => (
                    <li key={autor.id}>
                      <Link
                        href={perfilHref(autor.id)}
                        className="flex items-center gap-3 py-2.5 transition hover:text-cmm-red"
                      >
                        <PadrinhoAvatar
                          nome={autor.nome}
                          src={autor.foto_url}
                          size={36}
                          papel={autor.papel}
                          padrinhoId={autor.id}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {autor.nome}
                        </span>
                        <NotaCaveirinha
                          value={autor.nota}
                          className="font-display text-lg text-cmm-red"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {podeAvaliar && (
              <div className="mt-4 border-t border-cmm-border pt-4">
                <label htmlFor={campoId} className="text-xs text-cmm-muted">
                  Sua nota:{" "}
                  <NotaCaveirinha value={nota} className="text-cmm-text" />
                </label>
                <input
                  id={campoId}
                  type="range"
                  min={0}
                  max={10}
                  step={0.1}
                  value={nota}
                  onChange={(e) => setNota(Number(e.target.value))}
                  className="mt-1 w-full accent-cmm-red"
                  aria-label="Nota de 0 a 10 caveirinhas para este top"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={salvar}
                    className="rounded bg-cmm-red px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cmm-red-hover disabled:opacity-50"
                  >
                    {!autenticado
                      ? "Dar minha nota"
                      : resumo.minha == null
                        ? "Salvar nota"
                        : "Atualizar nota"}
                  </button>
                  {autenticado && resumo.minha != null && (
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={remover}
                      className="rounded border border-cmm-border px-3 py-1.5 text-xs text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
