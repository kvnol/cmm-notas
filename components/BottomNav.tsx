"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackNavClick } from "@/lib/analytics";

type Tab = {
  id: string;
  href: string;
  label: string;
  match: (path: string) => boolean;
  icon: (ativo: boolean) => React.ReactNode;
};

function IconHome({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={ativo ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"
      />
    </svg>
  );
}

function IconRanking() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 20V10M12 20V4M20 20v-7"
      />
    </svg>
  );
}

function IconBatalhas({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={ativo ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M14.5 4.5 19 9l-7.5 7.5L7 12l7.5-7.5Z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m9.5 19.5-4.5-4.5"
      />
    </svg>
  );
}

function IconPadrinhos({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={ativo ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1"
      />
      <circle cx="10" cy="7" r="3" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M20 19v-1a3.5 3.5 0 0 0-2.5-3.35"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.5 4.1a3 3 0 0 1 0 5.8"
      />
    </svg>
  );
}

function IconConta({ ativo }: { ativo: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={ativo ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <circle cx="12" cy="8" r="3.25" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.5 19.5c1.6-3 4-4.5 6.5-4.5s4.9 1.5 6.5 4.5"
      />
    </svg>
  );
}

const TABS: Tab[] = [
  {
    id: "inicio",
    href: "/",
    label: "Início",
    match: (p) => p === "/",
    icon: (ativo) => <IconHome ativo={ativo} />,
  },
  {
    id: "ranking",
    href: "/ranking",
    label: "Ranking",
    match: (p) => p.startsWith("/ranking"),
    icon: () => <IconRanking />,
  },
  {
    id: "batalhas",
    href: "/batalhas",
    label: "Batalhas",
    match: (p) => p.startsWith("/batalhas"),
    icon: (ativo) => <IconBatalhas ativo={ativo} />,
  },
  {
    id: "padrinhos",
    href: "/padrinhos",
    label: "Padrinhos",
    match: (p) => p === "/padrinhos" || p.startsWith("/padrinhos/"),
    icon: (ativo) => <IconPadrinhos ativo={ativo} />,
  },
  {
    id: "conta",
    href: "/perfil",
    label: "Conta",
    match: (p) =>
      p.startsWith("/perfil") ||
      p.startsWith("/seguranca") ||
      p.startsWith("/voce-vs-podcast"),
    icon: (ativo) => <IconConta ativo={ativo} />,
  },
];

const TABBAR_H = "calc(3.5rem + 1px + env(safe-area-inset-bottom, 0px))";

function ocultarTabBar(pathname: string): boolean {
  return (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/offline") ||
    pathname.startsWith("/entrar") ||
    pathname.startsWith("/recuperar-senha") ||
    pathname.startsWith("/redefinir-senha")
  );
}

export function BottomNav() {
  const pathname = usePathname() || "/";
  const ocultar = ocultarTabBar(pathname);

  useEffect(() => {
    function aplicar() {
      const mobile = window.matchMedia("(max-width: 767px)").matches;
      const root = document.documentElement;
      if (ocultar || !mobile) {
        root.style.setProperty("--cmm-tabbar-h", "0px");
        // tab bar não cobre o home indicator — player/FAB precisam do inset
        root.style.setProperty(
          "--cmm-safe-dock",
          "env(safe-area-inset-bottom, 0px)"
        );
      } else {
        root.style.setProperty("--cmm-tabbar-h", TABBAR_H);
        root.style.setProperty("--cmm-safe-dock", "0px");
      }
    }
    aplicar();
    const mq = window.matchMedia("(max-width: 767px)");
    mq.addEventListener("change", aplicar);
    return () => {
      mq.removeEventListener("change", aplicar);
      // volta ao default do CSS (mobile) ao desmontar
      document.documentElement.style.removeProperty("--cmm-tabbar-h");
      document.documentElement.style.removeProperty("--cmm-safe-dock");
    };
  }, [ocultar]);

  if (ocultar) return null;

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-cmm-border bg-cmm-card/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex h-14 max-w-lg items-stretch justify-between px-1">
        {TABS.map((tab) => {
          const ativo = tab.match(pathname);
          return (
            <li key={tab.id} className="flex min-w-0 flex-1">
              <Link
                href={tab.href}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[10px] transition ${
                  ativo
                    ? "text-cmm-red"
                    : "text-cmm-muted hover:text-cmm-text"
                }`}
                aria-current={ativo ? "page" : undefined}
                onClick={() => trackNavClick(tab.href, "tabs")}
              >
                {tab.icon(ativo)}
                <span className="truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
