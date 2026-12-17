"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  trackLoginFail,
  trackLoginStep,
  trackLoginSuccess,
  trackSignUp,
} from "@/lib/analytics";
import { mutacaoPadrinho, pedirBackgroundSync } from "@/lib/offline-fila";
import {
  payloadAtribuicaoReco,
  removerAtribuicaoReco,
} from "@/lib/reco-attribution";
import { mascararTelefone } from "@/lib/telefone";
import type { PendingVote } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  aberto: boolean;
  pendingVote: PendingVote | null;
  onClose: () => void;
  onSuccess: () => void;
};

type Passo = "telefone" | "cadastro" | "senha" | "totp";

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
  const [senha, setSenha] = useState("");
  const [codigoTotp, setCodigoTotp] = useState("");
  const [desafio, setDesafio] = useState("");
  const [exigeCodigo, setExigeCodigo] = useState(false);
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
    setSenha("");
    setCodigoTotp("");
    setDesafio("");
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
    const atr = payloadAtribuicaoReco(pendingVote.slug);
    const r = await mutacaoPadrinho(`/api/albuns/${pendingVote.slug}/voto`, {
      method: "PUT",
      body: JSON.stringify({ nota: pendingVote.nota, ...atr }),
      label: "Salvar voto",
    });
    if (!r.ok) {
      toast(r.erro ?? "Login ok, mas o voto não foi salvo.", "erro");
      return;
    }
    removerAtribuicaoReco(pendingVote.slug);
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Login ok. Voto guardado — publica quando ficar online.");
      return;
    }
    toast("Voto salvo!");
  }

  async function aposAuth(data?: { conta_reativada?: boolean }) {
    try {
      sessionStorage.removeItem("cmm_aviso_seguranca");
    } catch {
      /* ignore */
    }
    await aplicarVotoPendente();
    toast(
      data?.conta_reativada
        ? "Conta reativada. Bem-vindo de volta!"
        : "Bem-vindo!"
    );
    onSuccess();
    router.refresh();
  }

  async function tratarLogin(
    data: {
      precisa_senha?: boolean;
      precisa_totp?: boolean;
      desafio?: string;
      conta_reativada?: boolean;
    },
    method: "telefone" | "senha" | "totp" | "cadastro"
  ) {
    if (data.precisa_senha) {
      setPasso("senha");
      trackLoginStep("senha");
      setErro(null);
      return false;
    }
    if (data.precisa_totp && data.desafio) {
      setDesafio(data.desafio);
      setPasso("totp");
      trackLoginStep("totp");
      setErro(null);
      return false;
    }
    if (method === "cadastro") trackSignUp();
    trackLoginSuccess(method);
    return true;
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
        const msg = data.erro ?? "Não foi possível verificar o telefone.";
        setErro(msg);
        trackLoginFail("telefone", msg);
        return;
      }
      if (data.existe) {
        const entrou = await tratarLogin(data, "telefone");
        if (entrou) await aposAuth(data);
        return;
      }
      setExigeCodigo(Boolean(data.exige_codigo));
      setPasso("cadastro");
      trackLoginStep("cadastro");
    } catch {
      setErro("Falha de rede. Tente novamente.");
      trackLoginFail("telefone", "rede");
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
        const msg = data.erro ?? "Não foi possível concluir o cadastro.";
        setErro(msg);
        trackLoginFail("cadastro", msg);
        return;
      }
      const entrou = await tratarLogin(data, "cadastro");
      if (entrou) await aposAuth(data);
    } catch {
      setErro("Falha de rede. Tente novamente.");
      trackLoginFail("cadastro", "rede");
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarSenha(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const res = await fetch("/api/auth/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone, senha }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.erro ?? "Não foi possível entrar.";
        setErro(msg);
        trackLoginFail("senha", msg);
        return;
      }
      const entrou = await tratarLogin(data, "senha");
      if (entrou) await aposAuth(data);
    } catch {
      setErro("Falha de rede. Tente novamente.");
      trackLoginFail("senha", "rede");
    } finally {
      setCarregando(false);
    }
  }

  async function confirmarTotp(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const res = await fetch("/api/auth/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ desafio, codigo: codigoTotp }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.erro ?? "Não foi possível confirmar o código.";
        setErro(msg);
        trackLoginFail("totp", msg);
        return;
      }
      trackLoginSuccess("totp");
      await aposAuth(data);
    } catch {
      setErro("Falha de rede. Tente novamente.");
      trackLoginFail("totp", "rede");
    } finally {
      setCarregando(false);
    }
  }

  const descricao =
    passo === "telefone"
      ? "Informe seu telefone de padrinho. Você pode navegar no site sem conta; para votar e interagir, entre ou crie a sua."
      : passo === "cadastro"
        ? exigeCodigo
          ? "Primeiro acesso: diga como quer aparecer e informe o código do grupo."
          : "Primeiro acesso: diga como quer aparecer no site."
        : passo === "senha"
          ? "Esta conta tem senha. Informe-a para entrar."
          : "Digite o código de 6 dígitos do Google Authenticator.";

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
            <p className="mt-1 text-sm text-cmm-muted">{descricao}</p>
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

        {passo === "telefone" && (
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
        )}

        {passo === "cadastro" && (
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
                  type="text"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base text-cmm-text"
                  aria-label="Código de acesso"
                  autoComplete="off"
                  spellCheck={false}
                />
                <span className="mt-1 block text-[11px] text-cmm-muted">
                  Peça o código no grupo dos padrinhos. Quem já tem conta entra
                  só com o telefone (e senha, se tiver).
                </span>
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

        {passo === "senha" && (
          <form onSubmit={confirmarSenha} className="mt-5 space-y-4">
            <p className="text-xs text-cmm-muted">Telefone: {telefone}</p>
            <label className="block text-xs text-cmm-muted">
              Senha
              <input
                type="password"
                required
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base text-cmm-text"
                aria-label="Senha"
                autoFocus
              />
            </label>
            <Link
              href="/recuperar-senha"
              onClick={onClose}
              className="inline-block text-sm text-cmm-muted hover:text-cmm-red"
            >
              Esqueci a senha
            </Link>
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
                  setSenha("");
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
                {carregando ? "Entrando…" : "Entrar"}
              </button>
            </div>
          </form>
        )}

        {passo === "totp" && (
          <form onSubmit={confirmarTotp} className="mt-5 space-y-4">
            <label className="block text-xs text-cmm-muted">
              Código do autenticador
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
                maxLength={6}
                value={codigoTotp}
                onChange={(e) =>
                  setCodigoTotp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2.5 text-base tracking-[0.3em] text-cmm-text"
                aria-label="Código do Google Authenticator"
                autoFocus
              />
            </label>
            {erro && (
              <p className="text-sm text-red-300" role="alert">
                {erro}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasso("senha");
                  setCodigoTotp("");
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
                {carregando ? "Confirmando…" : "Confirmar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
