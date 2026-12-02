"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  slug: string;
  autenticado: boolean;
  notaInicial: number | null;
};

export function VoteControl({ slug, autenticado, notaInicial }: Props) {
  const [nota, setNota] = useState(notaInicial ?? 7);
  const [salvando, setSalvando] = useState(false);
  const [atual, setAtual] = useState(notaInicial);
  const router = useRouter();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  async function salvar() {
    if (!autenticado) {
      openAuth({
        pendingVote: { slug, nota },
        onSuccess: () => router.refresh(),
      });
      return;
    }

    setSalvando(true);
    const anterior = atual;
    setAtual(nota);
    try {
      const res = await fetch(`/api/albuns/${slug}/voto`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nota }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAtual(anterior);
        toast(data.erro ?? "Erro ao salvar voto.", "erro");
        return;
      }
      toast(anterior == null ? "Voto salvo!" : "Voto atualizado!");
      router.refresh();
    } catch {
      setAtual(anterior);
      toast("Falha de rede ao salvar voto.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function remover() {
    if (!confirm("Remover seu voto neste álbum?")) return;
    setSalvando(true);
    const anterior = atual;
    setAtual(null);
    try {
      const res = await fetch(`/api/albuns/${slug}/voto`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setAtual(anterior);
        toast(data.erro ?? "Erro ao remover voto.", "erro");
        return;
      }
      toast("Voto removido.");
      router.refresh();
    } catch {
      setAtual(anterior);
      toast("Falha de rede ao remover voto.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
      <label
        htmlFor="nota-slider"
        className="font-display text-lg tracking-wide text-cmm-text"
      >
        Sua nota: <span className="text-cmm-red">{nota.toFixed(1)}</span>
      </label>
      <input
        id="nota-slider"
        type="range"
        min={0}
        max={10}
        step={0.1}
        value={nota}
        onChange={(e) => setNota(Number(e.target.value))}
        className="mt-3 w-full accent-cmm-red"
        aria-label="Nota de 0 a 10"
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={nota}
      />
      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={10}
          step={0.1}
          value={nota}
          onChange={(e) => {
            const v = Math.round(Number(e.target.value) * 10) / 10;
            if (!Number.isNaN(v)) setNota(Math.min(10, Math.max(0, v)));
          }}
          className="w-20 rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
          aria-label="Nota numérica"
        />
        <span className="text-xs text-cmm-muted">0 – 10 · passo 0,1</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={salvando}
          onClick={salvar}
          className="rounded bg-cmm-red px-4 py-2 text-sm font-medium text-white transition hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {!autenticado
            ? "Dar minha nota"
            : atual == null
              ? "Salvar voto"
              : "Atualizar voto"}
        </button>
        {autenticado && atual != null && (
          <button
            type="button"
            disabled={salvando}
            onClick={remover}
            className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
          >
            Remover voto
          </button>
        )}
      </div>
      {!autenticado && (
        <p className="mt-3 text-xs text-cmm-muted">
          Você precisa entrar como padrinho. Se for o primeiro acesso, o
          cadastro é feito na hora.
        </p>
      )}
    </div>
  );
}
