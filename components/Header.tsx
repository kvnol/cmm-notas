"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  padrinho?: { id: string; nome: string } | null;
};

export function Header({ padrinho }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();
  const [menuAberto, setMenuAberto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(padrinho?.nome ?? "");
  const [salvando, setSalvando] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNome(padrinho?.nome ?? "");
  }, [padrinho?.nome]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuAberto(false);
        setEditando(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, []);

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast("Sessão encerrada.");
    setMenuAberto(false);
    router.refresh();
    router.push("/");
  }

  async function salvarNome(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao salvar nome.", "erro");
        return;
      }
      toast("Nome atualizado.");
      setEditando(false);
      setMenuAberto(false);
      router.refresh();
    } catch {
      toast("Falha de rede ao salvar nome.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-cmm-border/80 bg-cmm-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:ring-offset-0"
          aria-label="CMM Notas — início"
        >
          <Image
            src="/logo.png"
            alt="Crazy Metal Mind"
            width={36}
            height={36}
            className="h-9 w-9 rounded-sm"
            priority
          />
          <span className="font-display text-xl tracking-wide text-cmm-text sm:text-2xl">
            CMM <span className="text-cmm-red">Notas</span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/batalhas"
            className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
          >
            Batalhas
          </Link>
          <Link
            href="/ranking"
            className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
          >
            Ranking
          </Link>
          {padrinho ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuAberto((v) => !v)}
                className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-text transition hover:border-cmm-red"
                aria-haspopup="menu"
                aria-expanded={menuAberto}
                aria-label="Menu do padrinho"
              >
                <span className="max-w-[10rem] truncate sm:inline">
                  {padrinho.nome}
                </span>
              </button>
              {menuAberto && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-lg border border-cmm-border bg-cmm-card p-3 shadow-red-glow"
                >
                  {!editando ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setEditando(true)}
                        className="block w-full rounded px-2 py-2 text-left text-sm hover:bg-cmm-bg"
                      >
                        Meu perfil
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={sair}
                        className="block w-full rounded px-2 py-2 text-left text-sm text-cmm-muted hover:bg-cmm-bg hover:text-cmm-text"
                      >
                        Sair
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={salvarNome} className="space-y-2">
                      <p className="text-xs font-medium text-cmm-muted">
                        Meu perfil
                      </p>
                      <label className="block text-xs text-cmm-muted">
                        Nome
                        <input
                          value={nome}
                          onChange={(e) => setNome(e.target.value)}
                          minLength={2}
                          maxLength={40}
                          required
                          className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
                          aria-label="Editar nome"
                        />
                      </label>
                      <p className="text-[11px] text-cmm-muted">
                        O telefone não pode ser alterado.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditando(false);
                            setNome(padrinho.nome);
                          }}
                          className="rounded border border-cmm-border px-2 py-1.5 text-xs text-cmm-muted"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={salvando}
                          className="rounded bg-cmm-red px-2 py-1.5 text-xs text-white disabled:opacity-50"
                        >
                          Salvar
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuth()}
              className="rounded bg-cmm-red px-3 py-1.5 text-sm font-medium text-white transition hover:bg-cmm-red-hover hover:shadow-red-glow"
            >
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
