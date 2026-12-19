"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  abaNotificacao,
  type AbaNotificacao,
  type Notificacao,
  type TipoNotificacao,
} from "@/lib/notificacoes-shared";

const MQ_COMPACTA = "(max-width: 559px)";

function IconeSvg({
  children,
  className = "h-4 w-4",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function IconeTipoNotificacao({ tipo }: { tipo: TipoNotificacao }) {
  switch (tipo) {
    case "comentario_resposta":
    case "album_discussao":
    case "batalha_recado":
      return (
        <IconeSvg>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </IconeSvg>
      );
    case "comentario_curtida":
      return (
        <IconeSvg>
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
        </IconeSvg>
      );
    case "top_nota":
      return (
        <IconeSvg>
          <path d="M12 2l2.9 6.1L22 9.3l-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 7.1-1.2z" />
        </IconeSvg>
      );
    case "voto_menor":
      return (
        <IconeSvg>
          <path d="M12 5v14M5 12l7 7 7-7" />
        </IconeSvg>
      );
    case "perfil_recado":
      return (
        <IconeSvg>
          <path d="M4 4h16v12H7l-3 3V4z" />
          <path d="M8 9h8M8 13h5" />
        </IconeSvg>
      );
    case "novo_padrinho":
      return (
        <IconeSvg>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
          <path d="M19 3l.6 1.4L21 5l-1.4.6L19 7l-.6-1.4L17 5l1.4-.6z" />
        </IconeSvg>
      );
    case "novo_album":
      return (
        <IconeSvg>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3" />
        </IconeSvg>
      );
    case "batalha_nova":
      return (
        <IconeSvg>
          <path d="M14.5 4.5l5 5-9 9-5-1 1-5 8-8z" />
          <path d="M13 6l5 5" />
          <path d="M4 20l3-1" />
        </IconeSvg>
      );
    case "batalha_rodada":
      return (
        <IconeSvg>
          <path d="M21 12a9 9 0 1 1-2.6-6.4" />
          <path d="M21 3v6h-6" />
        </IconeSvg>
      );
    case "batalha_resultado":
      return (
        <IconeSvg>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H5a2 2 0 0 0 0 4h2M17 6h2a2 2 0 0 1 0 4h-2" />
        </IconeSvg>
      );
    case "compatibilidade":
      return (
        <IconeSvg>
          <path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
          <path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" />
        </IconeSvg>
      );
    case "top5_comum":
      return (
        <IconeSvg>
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </IconeSvg>
      );
    case "ranking_movimento":
      return (
        <IconeSvg>
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M14 7h7v7" />
        </IconeSvg>
      );
    case "seguindo":
      return (
        <IconeSvg>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M19 8v6M22 11h-6" />
        </IconeSvg>
      );
    case "novo_seguidor":
      return (
        <IconeSvg>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M17 11l2 2 4-4" />
        </IconeSvg>
      );
    default:
      return (
        <IconeSvg>
          <path d="M18 8A6 6 0 1 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </IconeSvg>
      );
  }
}

type PaginaDia = {
  dia: string;
  rotulo: string;
  itens: Notificacao[];
};

function PainelNotificacoes({
  paginas,
  naoLidas,
  temMais,
  carregandoMais,
  carregandoLista,
  compacta,
  onFechar,
  onMarcar,
  onCarregarMais,
}: {
  paginas: PaginaDia[];
  naoLidas: number;
  temMais: boolean;
  carregandoMais: boolean;
  carregandoLista: boolean;
  compacta: boolean;
  onFechar: () => void;
  onMarcar: (opts: { id?: string; ids?: string[]; todas?: boolean }) => void;
  onCarregarMais: () => void;
}) {
  const [aba, setAba] = useState<AbaNotificacao>("importante");

  const itens = paginas.flatMap((p) => p.itens);
  const importantes = itens.filter(
    (n) => abaNotificacao(n.tipo) === "importante"
  );
  const gerais = itens.filter((n) => abaNotificacao(n.tipo) === "geral");
  const idsNaoLidasAba = (aba === "importante" ? importantes : gerais)
    .filter((n) => !n.lida)
    .map((n) => n.id);
  const naoLidasImportante = importantes.filter((n) => !n.lida).length;
  const naoLidasGeral = gerais.filter((n) => !n.lida).length;

  const paginasVisiveis = paginas
    .map((p) => ({
      ...p,
      itens: p.itens.filter((n) => abaNotificacao(n.tipo) === aba),
    }))
    .filter((p) => p.itens.length > 0);

  const vazio =
    !carregandoLista &&
    paginasVisiveis.length === 0 &&
    !temMais;

  return (
    <div
      className={
        compacta
          ? "fixed inset-0 z-[70] flex flex-col overflow-hidden bg-cmm-card"
          : "absolute right-0 z-50 mt-2 flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card shadow-red-glow"
      }
      role="dialog"
      aria-label="Lista de notificações"
      aria-modal={compacta ? true : undefined}
    >
      <div
        className={`flex shrink-0 items-center justify-between gap-2 border-b border-cmm-border ${
          compacta ? "px-4 py-3" : "px-3 py-2"
        }`}
      >
        <p className="text-sm font-medium">Notificações</p>
        <div className="flex items-center gap-3">
          {idsNaoLidasAba.length > 0 && (
            <button
              type="button"
              onClick={() => onMarcar({ ids: idsNaoLidasAba })}
              className="text-xs text-cmm-muted hover:text-cmm-red"
            >
              Marcar todas como lidas
            </button>
          )}
          {compacta && (
            <button
              type="button"
              onClick={onFechar}
              className="text-sm text-cmm-muted hover:text-cmm-red"
              aria-label="Fechar notificações"
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      <div
        className={`flex shrink-0 gap-1 border-b border-cmm-border ${
          compacta ? "px-4 pt-2" : "px-3 pt-2"
        }`}
        role="tablist"
        aria-label="Tipo de notificação"
      >
        {(
          [
            {
              id: "importante" as const,
              label: "Importante",
              count: naoLidasImportante,
            },
            { id: "geral" as const, label: "Geral", count: naoLidasGeral },
          ] as const
        ).map((t) => {
          const ativa = aba === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setAba(t.id)}
              className={`relative -mb-px border-b-2 px-2.5 pb-2 text-sm transition ${
                ativa
                  ? "border-cmm-red text-cmm-text"
                  : "border-transparent text-cmm-muted hover:text-cmm-text"
              }`}
            >
              {t.label}
              {t.count > 0 ? (
                <span className="ml-1.5 inline-flex min-w-[1.1rem] justify-center rounded-full bg-cmm-red-solid px-1 text-[10px] font-medium leading-4 text-white">
                  {t.count > 9 ? "9+" : t.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {carregandoLista && paginas.length === 0 ? (
        <p
          className={`px-3 py-6 text-center text-sm text-cmm-muted ${
            compacta ? "flex-1 px-4" : ""
          }`}
        >
          Carregando…
        </p>
      ) : vazio ? (
        <p
          className={`px-3 py-6 text-center text-sm text-cmm-muted ${
            compacta ? "flex-1 px-4" : ""
          }`}
        >
          {aba === "importante"
            ? "Nenhuma notificação importante."
            : "Nada no geral ainda."}
        </p>
      ) : (
        <div
          className={`overflow-y-auto overscroll-contain ${
            compacta ? "min-h-0 flex-1" : "max-h-80"
          }`}
          role="tabpanel"
        >
          {paginasVisiveis.map((p) => (
            <div key={p.dia}>
              <p
                className={`sticky top-0 z-[1] border-b border-cmm-border/60 bg-cmm-card/95 text-[11px] font-medium uppercase tracking-wide text-cmm-muted backdrop-blur-sm ${
                  compacta ? "px-4 py-1.5" : "px-3 py-1.5"
                }`}
              >
                {p.rotulo}
              </p>
              <ul>
                {p.itens.map((n) => (
                  <li
                    key={n.id}
                    className={n.lida ? "" : "bg-cmm-red/10"}
                  >
                    <Link
                      href={n.href}
                      onClick={() => {
                        onFechar();
                        if (!n.lida) onMarcar({ id: n.id });
                      }}
                      className={`flex gap-2.5 text-sm transition ${
                        n.lida
                          ? "hover:bg-cmm-bg"
                          : "hover:bg-cmm-red/15"
                      } ${compacta ? "px-4 py-3" : "px-3 py-2.5"}`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                          n.lida
                            ? "bg-cmm-bg text-cmm-muted"
                            : "bg-cmm-red/15 text-cmm-red"
                        }`}
                        aria-hidden
                      >
                        <IconeTipoNotificacao tipo={n.tipo} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <p className="break-words text-cmm-text">{n.texto}</p>
                        <time
                          className="mt-0.5 block text-[11px] text-cmm-muted"
                          dateTime={n.criado_em}
                        >
                          {new Date(n.criado_em).toLocaleString("pt-BR")}
                        </time>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {paginasVisiveis.length === 0 && (temMais || carregandoLista) ? (
            <p className="px-3 py-4 text-center text-sm text-cmm-muted">
              Nada nesta aba nos dias carregados.
            </p>
          ) : null}
          {temMais ? (
            <div className="border-t border-cmm-border px-3 py-2">
              <button
                type="button"
                disabled={carregandoMais}
                onClick={onCarregarMais}
                className="w-full rounded border border-cmm-border py-2 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-red disabled:opacity-50"
              >
                {carregandoMais ? "Carregando…" : "Carregar dia anterior"}
              </button>
            </div>
          ) : null}
        </div>
      )}
      <span className="sr-only">{naoLidas} não lidas no total</span>
    </div>
  );
}

export function HeaderNotificacoes() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [paginas, setPaginas] = useState<PaginaDia[]>([]);
  const [antes, setAntes] = useState<string | null>(null);
  const [temMais, setTemMais] = useState(false);
  const [naoLidas, setNaoLidas] = useState(0);
  const [carregandoLista, setCarregandoLista] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [compacta, setCompacta] = useState(false);
  const [montado, setMontado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const painelCompacto = useRef<HTMLDivElement>(null);

  const carregarResumo = useCallback(async () => {
    try {
      const res = await fetch("/api/me/notificacoes?resumo=1", {
        cache: "no-store",
      });
      if (res.status === 401) {
        setNaoLidas(0);
        return;
      }
      const data = await res.json();
      if (!res.ok) return;
      setNaoLidas(Number(data.nao_lidas ?? 0));
    } catch {
      /* silencioso */
    }
  }, []);

  const carregarDia = useCallback(async (cursorAntes?: string | null) => {
    const qs = cursorAntes
      ? `?antes=${encodeURIComponent(cursorAntes)}`
      : "";
    const res = await fetch(`/api/me/notificacoes${qs}`, {
      cache: "no-store",
    });
    if (res.status === 401) {
      setPaginas([]);
      setAntes(null);
      setTemMais(false);
      setNaoLidas(0);
      return null;
    }
    const data = await res.json();
    if (!res.ok) return null;
    setNaoLidas(Number(data.nao_lidas ?? 0));
    setTemMais(Boolean(data.tem_mais));
    setAntes(
      typeof data.antes === "string" ? data.antes : null
    );
    const dia =
      typeof data.dia === "string" && typeof data.dia_rotulo === "string"
        ? {
            dia: data.dia as string,
            rotulo: data.dia_rotulo as string,
            itens: (data.notificacoes ?? []) as Notificacao[],
          }
        : null;
    return dia;
  }, []);

  const abrirLista = useCallback(async () => {
    setCarregandoLista(true);
    try {
      const dia = await carregarDia(null);
      setPaginas(dia ? [dia] : []);
    } catch {
      /* ignore */
    } finally {
      setCarregandoLista(false);
    }
  }, [carregarDia]);

  async function carregarMais() {
    if (!antes || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const dia = await carregarDia(antes);
      if (dia) {
        setPaginas((prev) => {
          if (prev.some((p) => p.dia === dia.dia)) return prev;
          return [...prev, dia];
        });
      }
    } catch {
      /* ignore */
    } finally {
      setCarregandoMais(false);
    }
  }

  useEffect(() => {
    setMontado(true);
    const mq = window.matchMedia(MQ_COMPACTA);
    setCompacta(mq.matches);
    function onChange() {
      setCompacta(mq.matches);
    }
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    void carregarResumo();
  }, [carregarResumo, pathname]);

  useEffect(() => {
    const id = window.setInterval(() => void carregarResumo(), 60_000);
    return () => window.clearInterval(id);
  }, [carregarResumo]);

  useEffect(() => {
    if (!aberto) return;
    void abrirLista();
  }, [aberto, abrirLista]);

  useEffect(() => {
    if (!aberto) return;

    function fora(e: MouseEvent) {
      const alvo = e.target as Node;
      if (caixa.current?.contains(alvo)) return;
      if (painelCompacto.current?.contains(alvo)) return;
      setAberto(false);
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }

    document.addEventListener("mousedown", fora);
    window.addEventListener("keydown", onKey);

    const anterior = document.body.style.overflow;
    if (compacta) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("mousedown", fora);
      window.removeEventListener("keydown", onKey);
    };
  }, [aberto, compacta]);

  async function marcar(opts: {
    id?: string;
    ids?: string[];
    todas?: boolean;
  }) {
    const idsMarcados = new Set(
      opts.todas
        ? paginas.flatMap((p) => p.itens).map((n) => n.id)
        : opts.ids?.length
          ? opts.ids
          : opts.id
            ? [opts.id]
            : []
    );
    setPaginas((prev) =>
      prev.map((p) => ({
        ...p,
        itens: p.itens.map((n) =>
          idsMarcados.has(n.id) ? { ...n, lida: true } : n
        ),
      }))
    );
    try {
      const body = opts.todas
        ? { todas: true }
        : opts.ids?.length
          ? { ids: opts.ids }
          : { id: opts.id };
      await fetch("/api/me/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      await carregarResumo();
    } catch {
      /* ignore */
    }
  }

  const badge =
    naoLidas > 9 ? "9+" : naoLidas > 0 ? String(naoLidas) : null;

  const painel = (
    <PainelNotificacoes
      paginas={paginas}
      naoLidas={naoLidas}
      temMais={temMais}
      carregandoMais={carregandoMais}
      carregandoLista={carregandoLista}
      compacta={compacta}
      onFechar={() => setAberto(false)}
      onMarcar={(opts) => void marcar(opts)}
      onCarregarMais={() => void carregarMais()}
    />
  );

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded border border-cmm-border text-cmm-text transition hover:border-cmm-red"
        aria-label={
          naoLidas
            ? `Notificações, ${naoLidas} não lidas`
            : "Notificações"
        }
        aria-haspopup="true"
        aria-expanded={aberto}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 1 1-6 0v-1m6 0H9"
          />
        </svg>
        {badge && (
          <span className="absolute -right-1 -top-1 min-w-[1.1rem] rounded-full bg-cmm-red-solid px-1 text-center text-[10px] font-medium leading-4 text-white">
            {badge}
          </span>
        )}
      </button>
      {aberto &&
        !compacta &&
        painel}
      {aberto &&
        compacta &&
        montado &&
        createPortal(
          <div ref={painelCompacto}>{painel}</div>,
          document.body
        )}
    </div>
  );
}
