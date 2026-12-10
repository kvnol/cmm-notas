"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { NotaTopResumo, TipoTop } from "@/lib/top-notas";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  alvoId: string;
  tipo: TipoTop;
  resumo: NotaTopResumo;
  autenticado: boolean;
  podeAvaliar: boolean;
};

export function NotaTopControl({
  alvoId,
  tipo,
  resumo,
  autenticado,
  podeAvaliar,
}: Props) {
  const [nota, setNota] = useState(resumo.minha ?? 7);
  const [salvando, setSalvando] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();
  const campoId = `nota-top-${tipo}`;

  async function salvar() {
    if (!autenticado) {
      openAuth({ onSuccess: () => router.refresh() });
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch(`/api/padrinhos/${alvoId}/top-nota`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo, nota }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao salvar a nota.", "erro");
        return;
      }
      toast(resumo.minha == null ? "Nota salva!" : "Nota atualizada!");
      router.refresh();
    } catch {
      toast("Falha de rede ao salvar a nota.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function remover() {
    if (!confirm("Remover sua nota deste top?")) return;
    setSalvando(true);
    try {
      const res = await fetch(
        `/api/padrinhos/${alvoId}/top-nota?tipo=${tipo}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao remover a nota.", "erro");
        return;
      }
      toast("Nota removida.");
      router.refresh();
    } catch {
      toast("Falha de rede ao remover a nota.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mt-3 border-t border-cmm-border pt-3">
      <p className="text-xs text-cmm-muted">
        Média{" "}
        <span className="font-display text-base text-cmm-red">
          {resumo.media != null ? resumo.media.toFixed(1) : "—"}
        </span>
        {" · "}
        {resumo.qtd} {resumo.qtd === 1 ? "nota" : "notas"}
      </p>
      {podeAvaliar && (
        <div className="mt-2">
          <label htmlFor={campoId} className="text-xs text-cmm-muted">
            Sua nota:{" "}
            <span className="text-cmm-text">{nota.toFixed(1)}</span>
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
            aria-label="Nota de 0 a 10 para este top"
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
  );
}
