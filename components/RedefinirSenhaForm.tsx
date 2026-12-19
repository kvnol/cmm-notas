"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function RedefinirSenhaForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const res = await fetch("/api/auth/redefinir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, senha, confirmacao }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro ?? "Não foi possível redefinir a senha.");
        return;
      }
      setOk(true);
    } catch {
      setErro("Falha de rede. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl tracking-wide">Nova senha</h1>
      {ok ? (
        <p className="mt-4 text-sm text-cmm-text" role="status">
          Senha redefinida. Entre de novo com o telefone e a nova senha.
        </p>
      ) : (
        <form onSubmit={(e) => void enviar(e)} className="mt-6 space-y-4">
          <label className="block text-xs text-cmm-muted">
            Nova senha
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="new-password"
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
            />
          </label>
          <label className="block text-xs text-cmm-muted">
            Confirmar senha
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              autoComplete="new-password"
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
            />
          </label>
          {erro && (
            <p className="text-sm text-red-300" role="alert">
              {erro}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando || !token}
            className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
          >
            {enviando ? "Salvando…" : "Salvar nova senha"}
          </button>
          {!token && (
            <p className="text-sm text-red-300" role="alert">
              Link de recuperação inválido.
            </p>
          )}
        </form>
      )}
      <Link
        href="/"
        className="mt-6 inline-block text-sm text-cmm-muted hover:text-cmm-red"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
