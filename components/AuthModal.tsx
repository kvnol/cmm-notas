"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { mascararTelefone } from "@/lib/telefone";
import type { PendingVote } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  aberto: boolean;
  pendingVote: PendingVote | null;
  onClose: () => void;
  onSuccess: () => void;
};

type Passo = "telefone" | "cadastro";

export function AuthModal({
  aberto,
  pendingVote,
  onClose,
  onSuccess,
}: Props) {
  const [passo, setPasso] = useState<Passo>("telefone");
  const [telefone, setTelefone] = useState("");
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState("");
  const [exigeCodigo, setExigeCodigo] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const tituloId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (!aberto) return;
    setPasso("telefone");
    setTelefone("");
    setNome("");
    setCodigo("");
    setErro(null);
    setCarregando(false);
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto, onClose]);

  if (!aberto) return null;

  async function aplicarVotoPendente() {
    if (!pendingVote) return;
    try {
      const res = await fetch(`/api/albuns/${pendingVote.slug}/voto`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nota: pendingVote.nota }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Login ok, mas o voto não foi salvo.", "erro");
        return;
      }
      toast("Voto salvo!");
    } catch {
      toast("Login ok, mas falhou ao salvar o voto.", "erro");
    }
  }

  async function aposAuth() {
    await aplicarVotoPendente();
    toast("Bem-vindo!");
    onSuccess();
    router.refresh();
  }

  async function confirmarTelefone(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const res = await fetch("/api/auth/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro ?? "Não foi possível verificar o telefone.");
        return;
      }
      if (data.existe) {
        await aposAuth();
        return;
      }
      setExigeCodigo(Boolean(data.exige_codigo));
      setPasso("cadastro");
    } catch {
      setErro("Falha de rede. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarCadastro(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telefone,
          nome,
          ...(exigeCodigo ? { codigo } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro ?? "Não foi possível concluir o cadastro.");
        return;
      }
      await aposAuth();
    } catch {
      setErro("Falha de rede. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="w-full max-w-md rounded-lg border border-cmm-border bg-cmm-card p-5 shadow-red-glow"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={tituloId}
              className="font-display text-2xl tracking-wide text-cmm-text"
            >
              Entrar para votar
            </h2>
            <p className="mt-1 text-sm text-cmm-muted">
              {passo === "telefone"
                ? "Informe seu telefone de padrinho."
                : "Primeiro acesso: diga como quer aparecer e o código do grupo."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-cmm-border px-2 py-1 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        {passo === "telefone" ? (
          <form onSubmit={confirmarTelefone} className="mt-5 space-y-4">
            <label className="block text-xs text-cmm-muted">
              Telefone
              <input
                ref={inputRef}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={telefone}
                onChange={(e) => setTelefone(mascararTelefone(e.target.value))}
                placeholder="(11) 99999-8888"
                className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base text-cmm-text"
                aria-label="Telefone com DDD"
              />
            </label>
            {erro && (
              <p className="text-sm text-red-300" role="alert">
                {erro}
              </p>
            )}
            <button
              type="submit"
              disabled={carregando}
              className="w-full rounded bg-cmm-red py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover disabled:opacity-50"
            >
              {carregando ? "Verificando…" : "Continuar"}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmarCadastro} className="mt-5 space-y-4">
            <p className="text-xs text-cmm-muted">Telefone: {telefone}</p>
            <label className="block text-xs text-cmm-muted">
              Nome ou apelido
              <input
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base text-cmm-text"
                aria-label="Nome ou apelido"
                autoFocus
              />
            </label>
            {exigeCodigo && (
              <label className="block text-xs text-cmm-muted">
                Código de acesso dos padrinhos
                <input
                  type="password"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base text-cmm-text"
                  aria-label="Código de acesso"
                  autoComplete="one-time-code"
                />
              </label>
            )}
            {erro && (
              <p className="text-sm text-red-300" role="alert">
                {erro}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasso("telefone");
                  setErro(null);
                }}
                className="rounded border border-cmm-border px-4 py-2.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={carregando}
                className="flex-1 rounded bg-cmm-red py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover disabled:opacity-50"
              >
                {carregando ? "Cadastrando…" : "Criar conta e entrar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
