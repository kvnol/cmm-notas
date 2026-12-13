"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ACOES_SEGUIR_UI,
  prefsSeguirPadrao,
  temAlgumaAcaoSeguir,
  type PrefsSeguir,
} from "@/lib/seguir";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  alvoId: string;
  nome: string;
  autenticado: boolean;
};

export function SeguirPadrinho({ alvoId, nome, autenticado }: Props) {
  const [seguindo, setSeguindo] = useState(false);
  const [prefs, setPrefs] = useState<PrefsSeguir>(prefsSeguirPadrao);
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState<PrefsSeguir>(prefsSeguirPadrao);
  const [salvando, setSalvando] = useState(false);
  const tituloId = useId();
  const { openAuth } = useAuthModal();
  const { toast } = useToast();
  const router = useRouter();

  const carregar = useCallback(async () => {
    if (!autenticado) return;
    try {
      const res = await fetch(
        `/api/padrinhos/${encodeURIComponent(alvoId)}/seguir`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) return;
      setSeguindo(Boolean(data.seguindo));
      if (data.prefs) setPrefs(data.prefs);
    } catch {
      /* silencioso */
    }
  }, [alvoId, autenticado]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (!aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto]);

  function abrirModal() {
    if (!autenticado) {
      openAuth({ onSuccess: () => router.refresh() });
      return;
    }
    setRascunho(seguindo ? prefs : prefsSeguirPadrao());
    setAberto(true);
  }

  async function salvar() {
    if (!temAlgumaAcaoSeguir(rascunho)) {
      toast("Marque pelo menos uma ação.", "erro");
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch(
        `/api/padrinhos/${encodeURIComponent(alvoId)}/seguir`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(rascunho),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível seguir.", "erro");
        return;
      }
      setSeguindo(true);
      setPrefs(data.prefs ?? rascunho);
      setAberto(false);
      toast(seguindo ? "Preferências salvas." : `Você segue ${nome}.`);
    } catch {
      toast("Falha de rede.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function deixar() {
    setSalvando(true);
    try {
      const res = await fetch(
        `/api/padrinhos/${encodeURIComponent(alvoId)}/seguir`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível deixar de seguir.", "erro");
        return;
      }
      setSeguindo(false);
      setPrefs(prefsSeguirPadrao());
      setAberto(false);
      toast(`Você deixou de seguir ${nome}.`);
    } catch {
      toast("Falha de rede.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className={
          seguindo
            ? "mt-3 rounded border border-cmm-border px-3 py-1.5 text-xs font-medium text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
            : "mt-3 rounded bg-cmm-red px-3 py-1.5 text-xs font-medium text-white transition hover:bg-cmm-red-hover"
        }
      >
        {seguindo ? "Seguindo" : "Seguir"}
      </button>

      {aberto && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAberto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
            className="w-full max-w-md rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
          >
            <h2
              id={tituloId}
              className="font-display text-2xl tracking-wide text-cmm-text"
            >
              {seguindo ? `Avisos de ${nome}` : `Seguir ${nome}`}
            </h2>
            <p className="mt-1 text-sm text-cmm-muted">
              Escolha o que quer receber quando essa pessoa agir no site.
            </p>
            <ul className="mt-4 space-y-2">
              {ACOES_SEGUIR_UI.map((acao) => (
                <li key={acao.id}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-cmm-border px-3 py-2 hover:border-cmm-red">
                    <input
                      type="checkbox"
                      checked={rascunho[acao.id]}
                      onChange={(e) =>
                        setRascunho((atual) => ({
                          ...atual,
                          [acao.id]: e.target.checked,
                        }))
                      }
                      className="mt-1 accent-cmm-red"
                    />
                    <span>
                      <span className="block text-sm text-cmm-text">
                        {acao.label}
                      </span>
                      <span className="block text-xs text-cmm-muted">
                        {acao.descricao}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void salvar()}
                disabled={salvando}
                className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-60"
              >
                {salvando ? "Salvando…" : seguindo ? "Salvar" : "Seguir"}
              </button>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted"
              >
                Cancelar
              </button>
              {seguindo && (
                <button
                  type="button"
                  onClick={() => void deixar()}
                  disabled={salvando}
                  className="ml-auto text-sm text-cmm-muted hover:text-cmm-red"
                >
                  Deixar de seguir
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
