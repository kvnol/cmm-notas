"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DIAS_GRACE_EXCLUSAO } from "@/lib/excluir-conta";
import { useToast } from "./Toast";

export function ContaExclusao() {
  const router = useRouter();
  const { toast } = useToast();
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function excluir() {
    setEnviando(true);
    try {
      const res = await fetch("/api/me/excluir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacao }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível excluir a conta.", "erro");
        return;
      }
      toast(
        data.mensagem ??
          `Conta desativada. Você tem ${DIAS_GRACE_EXCLUSAO} dias para voltar.`
      );
      router.refresh();
      router.push("/");
    } catch {
      toast("Falha de rede ao excluir a conta.", "erro");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="mt-10 space-y-3 border-t border-cmm-border pt-8">
      <h2 className="font-display text-xl tracking-wide text-red-300">
        Zona de perigo
      </h2>
      <p className="text-sm text-cmm-muted">
        Ao excluir, a conta fica desativada por {DIAS_GRACE_EXCLUSAO} dias. Se
        você entrar de novo nesse período, a exclusão é cancelada e nada se
        perde.         Depois disso, perfil, notas, comentários e demais dados são
        apagados de forma permanente. O que entra e o que sai está na{" "}
        <Link href="/privacidade" className="text-cmm-red hover:text-cmm-red-hover">
          privacidade
        </Link>{" "}
        e nos{" "}
        <Link href="/termos" className="text-cmm-red hover:text-cmm-red-hover">
          termos
        </Link>
        .
      </p>

      {!aberto ? (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="rounded border border-red-800/80 px-4 py-2 text-sm text-red-300 transition hover:border-red-500 hover:bg-red-950/40"
        >
          Excluir minha conta
        </button>
      ) : (
        <div className="space-y-3 rounded-lg border border-red-900/60 bg-red-950/20 p-4">
          <p className="text-sm text-cmm-text">
            Digite <span className="font-medium text-red-200">EXCLUIR</span>{" "}
            para confirmar.
          </p>
          <input
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
            autoComplete="off"
            placeholder="EXCLUIR"
            className="w-full max-w-xs rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
            aria-label="Confirmação de exclusão"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                enviando || confirmacao.trim().toLowerCase() !== "excluir"
              }
              onClick={() => void excluir()}
              className="rounded bg-red-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-40"
            >
              {enviando ? "Excluindo…" : "Confirmar exclusão"}
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() => {
                setAberto(false);
                setConfirmacao("");
              }}
              className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted hover:text-cmm-text"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
