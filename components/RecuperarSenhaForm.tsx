"use client";

import Link from "next/link";
import { useState } from "react";

export function RecuperarSenhaForm() {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setMensagem(null);
    setEnviando(true);
    try {
      const res = await fetch("/api/auth/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro ?? "Não foi possível pedir a recuperação.");
        return;
      }
      setMensagem(
        data.mensagem ??
          "Se existir uma conta com este e-mail, enviaremos um link de recuperação."
      );
    } catch {
      setErro("Falha de rede. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl tracking-wide">Recuperar senha</h1>
      <p className="mt-2 text-sm text-cmm-muted">
        Informe o e-mail cadastrado na conta. Enviaremos um link para criar uma
        nova senha.
      </p>
      <form onSubmit={(e) => void enviar(e)} className="mt-6 space-y-4">
        <label className="block text-xs text-cmm-muted">
          E-mail
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
          />
        </label>
        {erro && (
          <p className="text-sm text-red-300" role="alert">
            {erro}
          </p>
        )}
        {mensagem && (
          <p className="text-sm text-cmm-text" role="status">
            {mensagem}
          </p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {enviando ? "Enviando…" : "Enviar link"}
        </button>
      </form>
      <Link
        href="/"
        className="mt-6 inline-block text-sm text-cmm-muted hover:text-cmm-red"
      >
        Voltar ao início
      </Link>
    </div>
  );
}
