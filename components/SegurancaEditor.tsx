"use client";

import { useEffect, useState } from "react";
import { PAGE_SHELL } from "@/lib/page-shell";
import { useToast } from "./Toast";

type Status = {
  disponivel: boolean;
  tem_senha: boolean;
  email: string | null;
  totp_ativo: boolean;
};

export function SegurancaEditor() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [senhaAtual, setSenhaAtual] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [senhaDesativar, setSenhaDesativar] = useState("");
  const [codigoDesativar, setCodigoDesativar] = useState("");

  async function carregar() {
    const res = await fetch("/api/me/seguranca", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      toast(data.erro ?? "Não foi possível carregar a segurança.", "erro");
      return;
    }
    setStatus(data);
    if (typeof data.email === "string") setEmail(data.email);
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function avisarMudanca() {
    window.dispatchEvent(new Event("cmm-seguranca"));
  }

  async function salvarSenha(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch("/api/me/seguranca/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          senha,
          confirmacao,
          senha_atual: senhaAtual,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível salvar a senha.", "erro");
        return;
      }
      toast(status?.tem_senha ? "Senha atualizada." : "Senha cadastrada.");
      setSenha("");
      setConfirmacao("");
      setSenhaAtual("");
      await carregar();
      avisarMudanca();
    } catch {
      toast("Falha de rede ao salvar a senha.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function iniciarTotp() {
    setSalvando(true);
    try {
      const res = await fetch("/api/me/seguranca/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "iniciar" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível iniciar o autenticador.", "erro");
        return;
      }
      setQr(data.qr ?? null);
      setSecret(data.secret ?? null);
      setCodigo("");
    } catch {
      toast("Falha de rede ao iniciar o autenticador.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarTotp(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch("/api/me/seguranca/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "confirmar", codigo }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Código inválido.", "erro");
        return;
      }
      toast("Google Authenticator ativado.");
      setQr(null);
      setSecret(null);
      setCodigo("");
      await carregar();
      avisarMudanca();
    } catch {
      toast("Falha de rede ao confirmar o autenticador.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function desativarTotp(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch("/api/me/seguranca/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "desativar",
          senha: senhaDesativar,
          codigo: codigoDesativar,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Não foi possível desativar.", "erro");
        return;
      }
      toast("Google Authenticator desativado.");
      setSenhaDesativar("");
      setCodigoDesativar("");
      await carregar();
      avisarMudanca();
    } catch {
      toast("Falha de rede ao desativar o autenticador.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  if (!status) {
    return (
      <p className={`${PAGE_SHELL} py-8 text-sm text-cmm-muted`}>
        Carregando segurança…
      </p>
    );
  }

  if (!status.disponivel) {
    return (
      <div className={`${PAGE_SHELL} py-8`}>
        <h1 className="font-display text-4xl tracking-wide">Segurança</h1>
        <p className="mt-3 text-sm text-cmm-muted">
          Rode supabase/migrate-seguranca.sql no banco para cadastrar senha,
          e-mail e Google Authenticator.
        </p>
      </div>
    );
  }

  return (
    <div className={`${PAGE_SHELL} space-y-8 py-8`}>
      <div>
        <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
          Segurança
        </h1>
        <p className="mt-2 text-sm text-cmm-muted">
          Cadastre uma senha com e-mail e ative o Google Authenticator. O
          e-mail serve para recuperar a senha se você esquecer.
        </p>
      </div>

      <form
        onSubmit={(e) => void salvarSenha(e)}
        className="space-y-4 rounded-lg border border-cmm-border bg-cmm-card p-4"
      >
        <h2 className="font-display text-2xl tracking-wide">Senha e e-mail</h2>
        <p className="text-sm text-cmm-muted">
          {status.tem_senha
            ? "A senha já está cadastrada. Para alterar, informe a senha atual."
            : "Ao cadastrar a senha, o próximo login pedirá telefone e senha."}
        </p>
        <label className="block text-xs text-cmm-muted">
          E-mail
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
          />
        </label>
        {status.tem_senha && (
          <label className="block text-xs text-cmm-muted">
            Senha atual
            <input
              type="password"
              required
              value={senhaAtual}
              onChange={(e) => setSenhaAtual(e.target.value)}
              autoComplete="current-password"
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
            />
          </label>
        )}
        <label className="block text-xs text-cmm-muted">
          {status.tem_senha ? "Nova senha" : "Senha"}
          <input
            type="password"
            required
            minLength={8}
            maxLength={72}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="new-password"
            className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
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
            className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
          />
        </label>
        <button
          type="submit"
          disabled={salvando}
          className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {status.tem_senha ? "Atualizar senha" : "Cadastrar senha"}
        </button>
      </form>

      <section className="space-y-4 rounded-lg border border-cmm-border bg-cmm-card p-4">
        <h2 className="font-display text-2xl tracking-wide">
          Google Authenticator
        </h2>
        {status.totp_ativo ? (
          <>
            <p className="text-sm text-cmm-muted">
              O autenticador está ativo. O login pedirá o código de 6 dígitos
              depois da senha.
            </p>
            <form
              onSubmit={(e) => void desativarTotp(e)}
              className="space-y-3"
            >
              <label className="block text-xs text-cmm-muted">
                Senha
                <input
                  type="password"
                  required
                  value={senhaDesativar}
                  onChange={(e) => setSenhaDesativar(e.target.value)}
                  autoComplete="current-password"
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                />
              </label>
              <label className="block text-xs text-cmm-muted">
                Código atual
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={codigoDesativar}
                  onChange={(e) =>
                    setCodigoDesativar(
                      e.target.value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  autoComplete="one-time-code"
                  className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                />
              </label>
              <button
                type="submit"
                disabled={salvando}
                className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
              >
                Desativar autenticador
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm text-cmm-muted">
              Gere um QR code, escaneie no Google Authenticator e confirme com
              o código de 6 dígitos.
            </p>
            {!qr && (
              <button
                type="button"
                disabled={salvando || !status.tem_senha}
                onClick={() => void iniciarTotp()}
                className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
              >
                Ativar Google Authenticator
              </button>
            )}
            {!status.tem_senha && (
              <p className="text-sm text-cmm-muted">
                Cadastre a senha e o e-mail antes de ativar o autenticador.
              </p>
            )}
            {qr && secret && (
              <form
                onSubmit={(e) => void confirmarTotp(e)}
                className="space-y-3"
              >
                {/* QR gerado no servidor; o segredo não sai para outro serviço. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qr}
                  alt="QR code do Google Authenticator"
                  width={220}
                  height={220}
                  className="rounded bg-white p-2"
                />
                <p className="text-sm text-cmm-muted">
                  Se não puder escanear, cadastre esta chave no aplicativo:
                </p>
                <p className="break-all font-mono text-sm text-cmm-text">
                  {secret}
                </p>
                <label className="block text-xs text-cmm-muted">
                  Código do autenticador
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={codigo}
                    onChange={(e) =>
                      setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    autoComplete="one-time-code"
                    className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                  />
                </label>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
                >
                  Confirmar e ativar
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
