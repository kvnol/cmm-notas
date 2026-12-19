"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { trackNavClick } from "@/lib/analytics";
import { PAGE_SHELL } from "@/lib/page-shell";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { limparCachePessoal } from "@/lib/sw-cache";
import { useAuthModal } from "./AuthProvider";
import { HeaderNotificacoes } from "./HeaderNotificacoes";
import { useInstalarApp } from "./InstalarApp";
import { useToast } from "./Toast";

type Props = {
  padrinho?: { id: string; nome: string } | null;
};

const linkNav =
  "rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text";

const NAV = [
  { href: "/batalhas", label: "Batalhas" },
  { href: "/ranking", label: "Ranking" },
  { href: "/padrinhos", label: "Padrinhos" },
] as const;

function saudacao(nome: string) {
  return `let's rock, ${nome}`;
}

function cliqueDentroDaConta(alvo: EventTarget | null) {
  return alvo instanceof Element && Boolean(alvo.closest("[data-header-conta]"));
}

export function Header({ padrinho }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();
  const { menuVisivel, instalar } = useInstalarApp();
  const [menuConta, setMenuConta] = useState(false);
  const [conta, setConta] = useState<{ id: string; nome: string } | null>(
    padrinho ?? null
  );
  const [papelStaff, setPapelStaff] = useState<"admin" | "editor" | null>(
    null
  );

  useEffect(() => {
    let ativo = true;
    void fetch("/api/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!ativo) return;
        if (data?.autenticado && data.padrinho?.id) {
          setConta({ id: data.padrinho.id, nome: data.padrinho.nome });
        } else {
          setConta(null);
          setPapelStaff(null);
        }
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [pathname, padrinho?.id]);

  useEffect(() => {
    if (!conta?.id) {
      setPapelStaff(null);
      return;
    }
    let ativo = true;
    void fetch("/api/admin/sessao", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!ativo) return;
        const papel =
          data?.papel === "admin" || data?.papel === "editor"
            ? data.papel
            : data?.admin
              ? "editor"
              : null;
        setPapelStaff(papel);
      })
      .catch(() => {
        if (ativo) setPapelStaff(null);
      });
    return () => {
      ativo = false;
    };
  }, [conta?.id, pathname]);

  useEffect(() => {
    setMenuConta(false);
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (!cliqueDentroDaConta(e.target)) {
        setMenuConta(false);
      }
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  async function sair() {
    setConta(null);
    setPapelStaff(null);
    setMenuConta(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await limparCachePessoal();
      toast("Sessão encerrada.");
    } catch {
      toast("Não foi possível encerrar a sessão.", "erro");
    }
    router.refresh();
    router.push("/");
  }

  const blocoConta = conta ? (
    <div className="relative" data-header-conta="">
      <button
        type="button"
        onClick={() => setMenuConta((v) => !v)}
        className="max-w-[11rem] truncate rounded border border-cmm-border px-3 py-1.5 text-left text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text"
        aria-haspopup="menu"
        aria-expanded={menuConta}
      >
        <span className="hidden sm:inline">{saudacao(conta.nome)}</span>
        <span className="sm:hidden">Conta</span>
      </button>
      {menuConta && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1 w-52 rounded-lg border border-cmm-border bg-cmm-card p-1 shadow-red-glow"
        >
          <Link
            href="/perfil"
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm text-cmm-text hover:bg-cmm-bg"
          >
            Editar perfil
          </Link>
          <Link
            href="/voce-vs-podcast"
            role="menuitem"
            onClick={() => {
              trackNavClick("/voce-vs-podcast", "menu");
              setMenuConta(false);
            }}
            className="block rounded px-2 py-2 text-sm text-cmm-text hover:bg-cmm-bg"
          >
            Você vs. Podcast
          </Link>
          {papelStaff && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setMenuConta(false)}
              className="block rounded px-2 py-2 text-sm text-cmm-text hover:bg-cmm-bg"
            >
              {papelStaff === "admin" ? "Admin" : "Editor"}
            </Link>
          )}
          <Link
            href="/seguranca"
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm text-cmm-text hover:bg-cmm-bg"
          >
            Segurança
          </Link>
          <Link
            href={perfilHref(conta.id)}
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm text-cmm-text hover:bg-cmm-bg"
          >
            Ver perfil público
          </Link>
          {menuVisivel && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuConta(false);
                instalar();
              }}
              className="block w-full rounded px-2 py-2 text-left text-sm text-cmm-text hover:bg-cmm-bg"
            >
              Adicionar na home
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => void sair()}
            className="block w-full rounded px-2 py-2 text-left text-sm text-cmm-muted hover:bg-cmm-bg hover:text-cmm-text"
          >
            Sair
          </button>
        </div>
      )}
    </div>
  ) : (
    <button
      type="button"
      onClick={() => openAuth()}
      className="rounded bg-cmm-red-solid px-3 py-1.5 text-sm font-medium text-white transition hover:bg-cmm-red-hover hover:shadow-red-glow"
    >
      Entrar
    </button>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-cmm-border/80 bg-cmm-bg/90 pt-[env(safe-area-inset-top,0px)] backdrop-blur">
      <div
        className={`${PAGE_SHELL} flex h-14 items-center justify-between gap-3 sm:h-16`}
      >
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 focus-visible:ring-offset-0"
          aria-label="Padrinhos CMM — início"
        >
          <Image
            src="/logo.png"
            alt="Crazy Metal Mind"
            width={36}
            height={36}
            className="h-9 w-9 rounded-sm"
            priority
          />
          <span className="truncate font-display text-xl tracking-wide text-cmm-text sm:text-2xl">
            Padrinhos <span className="text-cmm-red">CMM</span>
          </span>
        </Link>

        <div className="hidden items-center gap-2 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={linkNav}
              onClick={() => trackNavClick(item.href, "header")}
            >
              {item.label}
            </Link>
          ))}
          {conta && (
            <Link
              href="/voce-vs-podcast"
              className={linkNav}
              onClick={() => trackNavClick("/voce-vs-podcast", "header")}
            >
              Vs. Podcast
            </Link>
          )}
          {conta && <HeaderNotificacoes />}
          {blocoConta}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {conta && <HeaderNotificacoes />}
          {blocoConta}
        </div>
      </div>
    </header>
  );
}
