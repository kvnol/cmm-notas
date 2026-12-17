"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { trackNavClick } from "@/lib/analytics";
import { PAGE_SHELL } from "@/lib/page-shell";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { useAuthModal } from "./AuthProvider";
import { HeaderNotificacoes } from "./HeaderNotificacoes";
import { useInstalarApp } from "./InstalarApp";
import { useToast } from "./Toast";

type Props = {
  padrinho?: { id: string; nome: string } | null;
};

const linkNav =
  "rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text";

const linkDrawer =
  "block rounded-lg px-3 py-3 text-base text-cmm-text transition hover:bg-cmm-bg hover:text-cmm-red";

const NAV = [
  { href: "/batalhas", label: "Batalhas" },
  { href: "/ranking", label: "Ranking" },
  { href: "/padrinhos", label: "Padrinhos" },
] as const;

function emScrollHorizontal(alvo: EventTarget | null): boolean {
  let node = alvo instanceof Element ? alvo : null;
  while (node && node !== document.documentElement) {
    if (node instanceof HTMLElement && node.dataset.scrollX != null) {
      return true;
    }
    const estilo = window.getComputedStyle(node);
    const ox = estilo.overflowX;
    if (
      (ox === "auto" || ox === "scroll" || ox === "overlay") &&
      node.scrollWidth > node.clientWidth + 1
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function saudacao(nome: string) {
  return `let's rock, ${nome}`;
}

export function Header({ padrinho }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();
  const { menuVisivel, instalar } = useInstalarApp();
  const [menuConta, setMenuConta] = useState(false);
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [montado, setMontado] = useState(false);
  const [conta, setConta] = useState<{ id: string; nome: string } | null>(
    padrinho ?? null
  );
  const [papelStaff, setPapelStaff] = useState<"admin" | "editor" | null>(
    null
  );

  useEffect(() => {
    setMontado(true);
  }, []);

  // Fonte de verdade da sessão no client — evita Header preso após logout
  // por causa do Router Cache do App Router.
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
  const contaRef = useRef<HTMLDivElement>(null);
  const gesto = useRef<{
    x: number;
    y: number;
    ignorar: boolean;
  } | null>(null);

  useEffect(() => {
    setDrawerAberto(false);
    setMenuConta(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!contaRef.current?.contains(e.target as Node)) {
        setMenuConta(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (!drawerAberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerAberto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerAberto]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");

    function onStart(e: TouchEvent) {
      if (!mq.matches || e.touches.length !== 1) {
        gesto.current = null;
        return;
      }
      const t = e.touches[0]!;
      gesto.current = {
        x: t.clientX,
        y: t.clientY,
        ignorar: emScrollHorizontal(e.target),
      };
    }

    function onEnd(e: TouchEvent) {
      const inicio = gesto.current;
      gesto.current = null;
      if (!inicio || inicio.ignorar || !mq.matches) return;
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - inicio.x;
      const dy = t.clientY - inicio.y;
      if (Math.abs(dx) < 56) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.35) return;
      if (dx < 0) setDrawerAberto(true);
      else setDrawerAberto(false);
    }

    function onCancel() {
      gesto.current = null;
    }

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, []);

  async function sair() {
    setConta(null);
    setPapelStaff(null);
    setMenuConta(false);
    setDrawerAberto(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast("Sessão encerrada.");
    } catch {
      toast("Não foi possível encerrar a sessão.", "erro");
    }
    router.refresh();
    router.push("/");
  }

  function entrar() {
    setDrawerAberto(false);
    openAuth();
  }

  const blocoConta = conta ? (
    <div className="relative" ref={contaRef}>
      <button
        type="button"
        onClick={() => setMenuConta((v) => !v)}
        className="max-w-[14rem] truncate rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-text transition hover:border-cmm-red"
        aria-haspopup="menu"
        aria-expanded={menuConta}
        aria-label="Menu do perfil"
      >
        {saudacao(conta.nome)}
      </button>
      {menuConta && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-lg border border-cmm-border bg-cmm-card p-2 shadow-red-glow"
        >
          <Link
            href="/perfil"
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm hover:bg-cmm-bg"
          >
            Editar perfil
          </Link>
          <Link
            href="/voce-vs-podcast"
            role="menuitem"
            onClick={() => {
              setMenuConta(false);
              trackNavClick("/voce-vs-podcast", "menu");
            }}
            className="block rounded px-2 py-2 text-sm hover:bg-cmm-bg"
          >
            Você vs. Podcast
          </Link>
          {papelStaff && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setMenuConta(false)}
              className="block rounded px-2 py-2 text-sm hover:bg-cmm-bg"
            >
              {papelStaff === "admin" ? "Admin" : "Editor"}
            </Link>
          )}
          <Link
            href="/seguranca"
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm hover:bg-cmm-bg"
          >
            Segurança
          </Link>
          <Link
            href={perfilHref(conta.id)}
            role="menuitem"
            onClick={() => setMenuConta(false)}
            className="block rounded px-2 py-2 text-sm hover:bg-cmm-bg"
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
              className="block w-full rounded px-2 py-2 text-left text-sm hover:bg-cmm-bg"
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
      className="rounded bg-cmm-red px-3 py-1.5 text-sm font-medium text-white transition hover:bg-cmm-red-hover hover:shadow-red-glow"
    >
      Entrar
    </button>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-cmm-border/80 bg-cmm-bg/90 backdrop-blur">
      <div className={`${PAGE_SHELL} flex h-14 items-center justify-between gap-3 sm:h-16`}>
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
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-cmm-border text-cmm-text"
            aria-label={drawerAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={drawerAberto}
            aria-controls="menu-mobile"
            onClick={() => setDrawerAberto((v) => !v)}
          >
            <span className="sr-only">Menu</span>
            <span className="flex w-5 flex-col gap-1.5" aria-hidden>
              <span
                className={`h-0.5 w-full bg-current transition ${
                  drawerAberto ? "translate-y-2 rotate-45" : ""
                }`}
              />
              <span
                className={`h-0.5 w-full bg-current transition ${
                  drawerAberto ? "opacity-0" : ""
                }`}
              />
              <span
                className={`h-0.5 w-full bg-current transition ${
                  drawerAberto ? "-translate-y-2 -rotate-45" : ""
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {montado &&
        drawerAberto &&
        createPortal(
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Fechar menu"
            onClick={() => setDrawerAberto(false)}
          />
          <nav
            id="menu-mobile"
            className="absolute inset-y-0 right-0 flex w-[min(20rem,86vw)] flex-col border-l border-cmm-border bg-cmm-card shadow-red-glow"
            aria-label="Menu principal"
          >
            <div className="border-b border-cmm-border p-4">
              {conta ? (
                <div className="space-y-3">
                  <Link
                    href="/perfil"
                    onClick={() => setDrawerAberto(false)}
                    className="block font-display text-2xl tracking-wide text-cmm-text"
                  >
                    {saudacao(conta.nome)}
                  </Link>
                  <div className="flex flex-col gap-1">
                    <Link
                      href="/perfil"
                      onClick={() => setDrawerAberto(false)}
                      className="text-sm text-cmm-muted hover:text-cmm-red"
                    >
                      Editar perfil
                    </Link>
                    <Link
                      href="/voce-vs-podcast"
                      onClick={() => {
                        trackNavClick("/voce-vs-podcast", "drawer");
                        setDrawerAberto(false);
                      }}
                      className="text-sm text-cmm-muted hover:text-cmm-red"
                    >
                      Você vs. Podcast
                    </Link>
                    {papelStaff && (
                      <Link
                        href="/admin"
                        onClick={() => setDrawerAberto(false)}
                        className="text-sm text-cmm-muted hover:text-cmm-red"
                      >
                        {papelStaff === "admin" ? "Admin" : "Editor"}
                      </Link>
                    )}
                    <Link
                      href="/seguranca"
                      onClick={() => setDrawerAberto(false)}
                      className="text-sm text-cmm-muted hover:text-cmm-red"
                    >
                      Segurança
                    </Link>
                    <Link
                      href={perfilHref(conta.id)}
                      onClick={() => setDrawerAberto(false)}
                      className="text-sm text-cmm-muted hover:text-cmm-red"
                    >
                      Ver perfil público
                    </Link>
                    {menuVisivel && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerAberto(false);
                          instalar();
                        }}
                        className="text-left text-sm text-cmm-muted hover:text-cmm-red"
                      >
                        Adicionar na home
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={entrar}
                  className="w-full rounded bg-cmm-red px-3 py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover"
                >
                  Entrar
                </button>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    trackNavClick(item.href, "drawer");
                    setDrawerAberto(false);
                  }}
                  className={linkDrawer}
                >
                  {item.label}
                </Link>
              ))}
              {conta && (
                <Link
                  href="/voce-vs-podcast"
                  onClick={() => {
                    trackNavClick("/voce-vs-podcast", "drawer");
                    setDrawerAberto(false);
                  }}
                  className={linkDrawer}
                >
                  Você vs. Podcast
                </Link>
              )}
            </div>
            {conta && (
              <div className="border-t border-cmm-border p-3">
                <button
                  type="button"
                  onClick={() => void sair()}
                  className="w-full rounded px-3 py-2.5 text-left text-sm text-cmm-muted hover:bg-cmm-bg hover:text-cmm-text"
                >
                  Sair
                </button>
              </div>
            )}
          </nav>
        </div>,
          document.body
        )}
    </header>
  );
}
