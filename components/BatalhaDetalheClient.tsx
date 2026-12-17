"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trackBattleVote } from "@/lib/analytics";
import { nomeRodada } from "@/lib/batalhas";
import { mutacaoPadrinho, pedirBackgroundSync } from "@/lib/offline-fila";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { CommentsSection } from "./CommentsSection";
import { useAuthModal } from "./AuthProvider";
import { PAGE_SHELL } from "@/lib/page-shell";
import { BatalhaDetalheSkeleton } from "./Skeleton";
import { useToast } from "./Toast";

type ItemView = {
  id: string;
  titulo: string;
  imagem_url: string | null;
  votos: number;
};

type Confronto = {
  id: string;
  rodada: number;
  ordem: number;
  item_a: ItemView;
  item_b: ItemView;
  item_c: ItemView | null;
  vencedor_id: string | null;
  meu_voto_item_id: string | null;
  total_votos: number;
};

type Detalhe = {
  batalha: {
    id: string;
    slug: string;
    titulo: string;
    status: "ativa" | "encerrada";
    rodada_atual: number;
    encerramento_em: string;
    rodada_inicio_em: string;
    rodada_fim_em: string;
    criador_id: string;
  };
  criador_nome: string;
  criador_id?: string;
  confrontos: Confronto[];
  podio: Array<{
    id: string;
    titulo: string;
    imagem_url: string | null;
    lugar?: number;
  }>;
  rodada_nome: string;
  sou_criador: boolean;
  pode_editar?: boolean;
  pode_avancar?: boolean;
  pode_excluir?: boolean;
  autenticado: boolean;
};

function itensDoConfronto(c: Confronto): ItemView[] {
  return c.item_c ? [c.item_a, c.item_b, c.item_c] : [c.item_a, c.item_b];
}

type Props = { slug: string; autenticado: boolean };

function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ItemCard({
  item,
  confronto,
  podeVotar,
  vencedor,
  revelarVotos,
  onVotar,
  onVerVotantes,
}: {
  item: ItemView;
  confronto: Confronto;
  podeVotar: boolean;
  vencedor: boolean;
  revelarVotos: boolean;
  onVotar: (itemId: string) => void;
  onVerVotantes: (itemId: string) => void;
}) {
  const selecionado = confronto.meu_voto_item_id === item.id;
  return (
    <div
      role={podeVotar ? "button" : undefined}
      tabIndex={podeVotar ? 0 : undefined}
      aria-pressed={podeVotar ? selecionado : undefined}
      aria-label={podeVotar ? `Votar em ${item.titulo}` : undefined}
      onClick={podeVotar ? () => onVotar(item.id) : undefined}
      onKeyDown={
        podeVotar
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onVotar(item.id);
              }
            }
          : undefined
      }
      className={`flex flex-1 flex-col gap-2 rounded-lg border p-3 transition ${
        vencedor
          ? "border-cmm-red bg-cmm-red/10"
          : selecionado
            ? "border-cmm-red/60 bg-cmm-card"
            : "border-cmm-border bg-cmm-card"
      } ${
        podeVotar
          ? "cursor-pointer hover:border-cmm-red/70"
          : "cursor-default"
      }`}
    >
      {item.imagem_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imagem_url}
          alt=""
          className="h-28 w-full rounded object-cover"
        />
      ) : (
        <div className="flex h-28 items-center justify-center rounded bg-cmm-bg text-xs text-cmm-muted">
          Sem imagem
        </div>
      )}
      <p className="font-display text-xl leading-tight tracking-wide">
        {item.titulo}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2">
        <span
          aria-hidden
          className={`text-lg leading-none transition ${
            selecionado ? "text-cmm-red" : "text-cmm-muted"
          } ${!podeVotar ? "opacity-40" : ""}`}
        >
          ▲
        </span>
        {revelarVotos ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onVerVotantes(item.id);
            }}
            className="min-w-[2rem] font-display text-lg text-cmm-text hover:text-cmm-red"
            title="Ver quem votou"
            aria-label={`${item.votos} votos — ver nomes`}
          >
            {item.votos}
          </button>
        ) : (
          <span
            className="min-w-[2rem] text-center font-display text-lg text-cmm-muted/40"
            title="Votos revelados ao fim da fase"
            aria-label="Votos ocultos até o fim da fase"
          >
            ?
          </span>
        )}
        <span className="w-4" aria-hidden />
      </div>
    </div>
  );
}

/** Lista compacta de rodadas encerradas: vencedor | perdedor(es). */
function ConfrontoResumo({
  confronto,
  onVerVotantes,
}: {
  confronto: Confronto;
  onVerVotantes: (itemId: string) => void;
}) {
  const itens = itensDoConfronto(confronto);
  const ordenados = [...itens].sort((a, b) => {
    if (a.id === confronto.vencedor_id) return -1;
    if (b.id === confronto.vencedor_id) return 1;
    return b.votos - a.votos;
  });

  return (
    <div className="flex overflow-hidden rounded-lg border border-cmm-border bg-cmm-card">
      {ordenados.map((item, idx) => {
        const venceu = item.id === confronto.vencedor_id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onVerVotantes(item.id)}
            title="Ver quem votou"
            className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-left transition hover:bg-cmm-bg ${
              idx > 0 ? "border-l border-cmm-border" : ""
            } ${venceu ? "bg-cmm-red/5" : ""}`}
          >
            <span
              className={`min-w-0 flex-1 break-words text-sm leading-snug line-clamp-2 ${
                venceu
                  ? "font-medium text-cmm-text"
                  : "text-cmm-muted"
              }`}
            >
              {item.titulo}
            </span>
            <span
              className={`shrink-0 font-display text-sm ${
                venceu ? "text-cmm-red" : "text-cmm-muted"
              }`}
            >
              ({item.votos})
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Rodada aberta sem imagens: mesma densidade da lista, com voto. */
function ConfrontoCompactoVoto({
  confronto,
  podeVotar,
  revelarVotos,
  onVotar,
  onVerVotantes,
}: {
  confronto: Confronto;
  podeVotar: boolean;
  revelarVotos: boolean;
  onVotar: (itemId: string) => void;
  onVerVotantes: (itemId: string) => void;
}) {
  const itens = itensDoConfronto(confronto);
  return (
    <div className="flex overflow-hidden rounded-lg border border-cmm-border bg-cmm-card">
      {itens.map((item, idx) => {
        const selecionado = confronto.meu_voto_item_id === item.id;
        const venceu = confronto.vencedor_id === item.id;
        const titulo = (
          <span
            className={
              selecionado || venceu
                ? "font-medium text-cmm-text"
                : "text-cmm-muted"
            }
          >
            {item.titulo}
          </span>
        );
        return (
          <div
            key={item.id}
            className={`flex min-w-0 flex-1 items-center gap-1 ${
              idx > 0 ? "border-l border-cmm-border" : ""
            } ${
              venceu
                ? "bg-cmm-red/10"
                : selecionado
                  ? "bg-cmm-red/5"
                  : ""
            }`}
          >
            <button
              type="button"
              disabled={!podeVotar}
              onClick={() => onVotar(item.id)}
              aria-pressed={selecionado}
              aria-label={`Votar em ${item.titulo}`}
              className={`flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left transition ${
                podeVotar ? "hover:bg-cmm-bg" : "cursor-default opacity-60"
              }`}
            >
              <span
                aria-hidden
                className={`shrink-0 text-sm leading-none ${
                  selecionado ? "text-cmm-red" : "text-cmm-muted"
                }`}
              >
                ▲
              </span>
              <span className="min-w-0 flex-1 break-words text-sm leading-snug line-clamp-2">
                {titulo}
              </span>
            </button>
            {revelarVotos ? (
              <button
                type="button"
                onClick={() => onVerVotantes(item.id)}
                title="Ver quem votou"
                aria-label={`${item.votos} votos — ver nomes`}
                className="shrink-0 px-2 py-2 font-display text-sm text-cmm-red hover:text-cmm-text"
              >
                ({item.votos})
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function BatalhaDetalheClient({ slug, autenticado }: Props) {
  const [data, setData] = useState<Detalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [votantes, setVotantes] = useState<{
    titulo: string;
    nomes: string[];
    pessoas: Array<{ id: string; nome: string }>;
    confrontoId: string;
    itemId: string;
  } | null>(null);
  const votantesAbort = useRef<AbortController | null>(null);
  const [editTitulo, setEditTitulo] = useState("");
  const [editando, setEditando] = useState(false);
  /** Rodadas passadas abertas manualmente (a atual fica sempre aberta). */
  const [rodadasAbertas, setRodadasAbertas] = useState<Set<number>>(
    () => new Set()
  );
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  function toggleRodada(rodada: number) {
    setRodadasAbertas((prev) => {
      const next = new Set(prev);
      if (next.has(rodada)) next.delete(rodada);
      else next.add(rodada);
      return next;
    });
  }

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch(`/api/batalhas/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.erro ?? "Batalha não encontrada.", "erro");
        setData(null);
        return;
      }
      setData(json);
      setEditTitulo(json.batalha.titulo);
    } catch {
      toast("Falha de rede.", "erro");
    } finally {
      setCarregando(false);
    }
  }, [slug, toast]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const porRodada = useMemo(() => {
    if (!data) return [];
    const map = new Map<number, Confronto[]>();
    for (const c of data.confrontos) {
      const list = map.get(c.rodada) ?? [];
      list.push(c);
      map.set(c.rodada, list);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [data]);

  async function votar(confronto: Confronto, itemId: string) {
    if (!autenticado && !data?.autenticado) {
      openAuth({ onSuccess: carregar });
      return;
    }
    if (data?.batalha.status !== "ativa") return;
    if (confronto.rodada !== data?.batalha.rodada_atual) return;

    // Otimista local
    setData((prev) =>
      prev
        ? {
            ...prev,
            confrontos: prev.confrontos.map((c) =>
              c.id === confronto.id
                ? { ...c, meu_voto_item_id: itemId }
                : c
            ),
          }
        : prev
    );

    const r = await mutacaoPadrinho(
      `/api/batalhas/${encodeURIComponent(slug)}/confrontos/${confronto.id}/voto`,
      {
        method: "PUT",
        body: JSON.stringify({ item_id: itemId }),
        label: "Voto na batalha",
      }
    );
    if (!r.ok) {
      toast(r.erro ?? "Erro ao votar.", "erro");
      await carregar();
      return;
    }
    trackBattleVote({ slug, offline: r.offline });
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Voto guardado. Publica quando ficar online.");
      return;
    }
    const confrontoAtualizado = r.data.confronto as Confronto | undefined;
    if (confrontoAtualizado) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              confrontos: prev.confrontos.map((c) =>
                c.id === confrontoAtualizado.id ? confrontoAtualizado : c
              ),
            }
          : prev
      );
    } else {
      await carregar();
    }
  }

  async function verVotantes(confronto: Confronto, itemId: string) {
    const item = itensDoConfronto(confronto).find((i) => i.id === itemId);
    if (!item) return;

    votantesAbort.current?.abort();
    const ctrl = new AbortController();
    votantesAbort.current = ctrl;

    try {
      const res = await fetch(
        `/api/batalhas/${encodeURIComponent(slug)}/confrontos/${confronto.id}/votantes?item_id=${encodeURIComponent(item.id)}`,
        { cache: "no-store", signal: ctrl.signal }
      );
      const json = await res.json();
      if (!res.ok) {
        toast(json.erro ?? "Erro ao listar votos.", "erro");
        return;
      }
      const pessoas = (json.votantes ?? []) as Array<{
        id: string;
        nome: string;
      }>;
      const total =
        typeof json.total === "number" ? json.total : pessoas.length;

      setVotantes({
        titulo: item.titulo,
        nomes: json.nomes ?? pessoas.map((p) => p.nome),
        pessoas,
        confrontoId: confronto.id,
        itemId: item.id,
      });

      // Alinha o contador da UI com a listagem real do modal
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          confrontos: prev.confrontos.map((c) => {
            if (c.id !== confronto.id) return c;
            const patchItem = (it: ItemView | null) =>
              it && it.id === item.id ? { ...it, votos: total } : it;
            const item_a = patchItem(c.item_a) ?? c.item_a;
            const item_b = patchItem(c.item_b) ?? c.item_b;
            const item_c = patchItem(c.item_c);
            return {
              ...c,
              item_a,
              item_b,
              item_c,
              total_votos:
                item_a.votos +
                item_b.votos +
                (item_c?.votos ?? 0),
            };
          }),
        };
      });
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return;
      toast("Falha de rede ao listar votos.", "erro");
    }
  }

  async function salvarTitulo(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/batalhas/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titulo: editTitulo }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.erro ?? "Erro ao salvar.", "erro");
      return;
    }
    toast("Título atualizado.");
    setEditando(false);
    await carregar();
  }

  async function excluir() {
    if (!confirm("Excluir esta batalha e todos os votos?")) return;
    const res = await fetch(`/api/batalhas/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.erro ?? "Erro ao excluir.", "erro");
      return;
    }
    toast("Batalha excluída.");
    window.location.href = "/batalhas";
  }

  async function adiantar() {
    if (!data || data.batalha.status !== "ativa") return;
    const naFinal = data.batalha.rodada_atual >= 3;
    const ok = confirm(
      naFinal
        ? "Encerrar a final agora e definir o campeão com os votos atuais?"
        : "Fechar esta rodada com os votos atuais e abrir a próxima agora?"
    );
    if (!ok) return;
    const res = await fetch(
      `/api/batalhas/${encodeURIComponent(slug)}/avancar`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }
    );
    const json = await res.json();
    if (!res.ok) {
      toast(json.erro ?? "Erro ao adiantar rodada.", "erro");
      return;
    }
    toast(json.mensagem ?? "Rodada adiantada.");
    await carregar();
  }

  if (carregando) {
    return <BatalhaDetalheSkeleton />;
  }

  if (!data) {
    return (
      <div className={`${PAGE_SHELL} py-8`}>
        <Link href="/batalhas" className="text-sm text-cmm-muted hover:text-cmm-red">
          ← Batalhas
        </Link>
        <p className="mt-4 text-cmm-muted">Batalha não encontrada.</p>
      </div>
    );
  }

  const { batalha } = data;
  const rodadaAberta = batalha.status === "ativa";

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      <Link href="/batalhas" className="text-sm text-cmm-muted hover:text-cmm-red">
        ← Batalhas
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          {!editando ? (
            <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
              {batalha.titulo}
            </h1>
          ) : (
            <form onSubmit={salvarTitulo} className="flex flex-wrap gap-2">
              <input
                value={editTitulo}
                onChange={(e) => setEditTitulo(e.target.value)}
                className="rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm"
                minLength={3}
                maxLength={120}
                required
              />
              <button
                type="submit"
                className="rounded bg-cmm-red px-3 py-2 text-sm text-white"
              >
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setEditando(false)}
                className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted"
              >
                Cancelar
              </button>
            </form>
          )}
          <p className="mt-2 text-sm text-cmm-muted">
            Por{" "}
            <Link
              href={perfilHref(batalha.criador_id)}
              className="transition hover:text-cmm-red"
            >
              {data.criador_nome}
            </Link>
            {" · "}
            {rodadaAberta ? (
              <>
                {data.rodada_nome} até {formatarData(batalha.rodada_fim_em)}
                {" · "}
                encerra {formatarData(batalha.encerramento_em)}
              </>
            ) : (
              <>Encerrada · {formatarData(batalha.encerramento_em)}</>
            )}
          </p>
        </div>
        {(data.pode_editar ||
          data.pode_avancar ||
          data.pode_excluir ||
          data.sou_criador) && (
          <div className="flex flex-wrap gap-2">
            {rodadaAberta && (data.pode_avancar ?? data.sou_criador) && (
              <button
                type="button"
                onClick={() => void adiantar()}
                className="rounded border border-cmm-red/50 px-3 py-1.5 text-sm text-cmm-red hover:bg-cmm-red/10"
              >
                {batalha.rodada_atual >= 3
                  ? "Encerrar final"
                  : "Adiantar próxima rodada"}
              </button>
            )}
            {(data.pode_editar ?? data.sou_criador) && (
              <button
                type="button"
                onClick={() => setEditando(true)}
                className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:text-cmm-text"
              >
                Editar
              </button>
            )}
            {(data.pode_excluir ?? data.sou_criador) && (
              <button
                type="button"
                onClick={excluir}
                className="rounded border border-cmm-border px-3 py-1.5 text-sm text-red-400 hover:border-red-400"
              >
                Excluir
              </button>
            )}
          </div>
        )}
      </div>

      {data.podio.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl tracking-wide">Campeão</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {data.podio.map((p, i) => (
              <div
                key={p.id}
                className={`rounded-lg border bg-cmm-card p-3 text-center ${
                  (p.lugar ?? i + 1) === 1
                    ? "border-cmm-red/40"
                    : "border-cmm-border"
                }`}
              >
                <p className="text-xs text-cmm-muted">
                  {(p.lugar ?? i + 1) === 1
                    ? "Campeão"
                    : `${p.lugar ?? i + 1}º lugar`}
                </p>
                {p.imagem_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.imagem_url}
                    alt=""
                    className="mx-auto mt-2 h-20 w-20 rounded object-cover"
                  />
                )}
                <p className="mt-2 font-display text-xl tracking-wide">
                  {p.titulo}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-10 space-y-4">
        {porRodada.map(([rodada, confrontos]) => {
          const atual = rodada === batalha.rodada_atual && rodadaAberta;
          const expandida = atual || rodadasAbertas.has(rodada);
          return (
            <section
              key={rodada}
              className={atual ? "rounded-lg border border-cmm-red/30 bg-cmm-card/40 p-4 sm:p-5" : ""}
            >
              {atual ? (
                <h2 className="font-display text-2xl tracking-wide sm:text-3xl">
                  {nomeRodada(rodada)}
                  <span className="ml-2 text-sm font-sans text-cmm-red">
                    · votação aberta
                  </span>
                </h2>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleRodada(rodada)}
                  aria-expanded={expandida}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-cmm-border bg-cmm-card px-3 py-2.5 text-left transition hover:border-cmm-red/50"
                >
                  <span className="font-display text-xl tracking-wide text-cmm-muted">
                    {nomeRodada(rodada)}
                    <span className="ml-2 font-sans text-xs">
                      · {confrontos.length}{" "}
                      {confrontos.length === 1 ? "confronto" : "confrontos"}
                    </span>
                  </span>
                  <span className="text-cmm-muted" aria-hidden>
                    {expandida ? "▾" : "▸"}
                  </span>
                </button>
              )}
              {rodada === 3 && atual && (
                <p className="mt-1 text-sm text-cmm-muted">
                  Os 3 com mais votos na competição. Vote em um — só um campeão.
                </p>
              )}
              {expandida && (
                <div
                  className={`mt-4 ${atual ? "space-y-4" : "space-y-2"}`}
                >
                  {confrontos.map((c) => {
                    if (!atual) {
                      return (
                        <ConfrontoResumo
                          key={c.id}
                          confronto={c}
                          onVerVotantes={(id) => verVotantes(c, id)}
                        />
                      );
                    }
                    const itens = itensDoConfronto(c);
                    const algumaImagem = itens.some((i) => i.imagem_url);
                    if (!algumaImagem) {
                      return (
                        <ConfrontoCompactoVoto
                          key={c.id}
                          confronto={c}
                          podeVotar={atual}
                          revelarVotos={false}
                          onVotar={(id) => votar(c, id)}
                          onVerVotantes={(id) => verVotantes(c, id)}
                        />
                      );
                    }
                    const tripla = itens.length === 3;
                    return (
                      <div
                        key={c.id}
                        className={`grid gap-3 sm:items-stretch ${
                          tripla
                            ? "sm:grid-cols-3"
                            : "sm:grid-cols-[1fr_auto_1fr]"
                        }`}
                      >
                        {itens.map((item, idx) => (
                          <div key={item.id} className="contents">
                            {!tripla && idx === 1 && (
                              <div className="flex items-center justify-center font-display text-xl text-cmm-muted">
                                ×
                              </div>
                            )}
                            <ItemCard
                              item={item}
                              confronto={c}
                              podeVotar={atual}
                              vencedor={c.vencedor_id === item.id}
                              revelarVotos={false}
                              onVotar={(id) => votar(c, id)}
                              onVerVotantes={(id) => verVotantes(c, id)}
                            />
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <CommentsSection
        apiPath={`/api/batalhas/${encodeURIComponent(slug)}/comentarios`}
        autenticado={autenticado}
        titulo="Mural"
        vazio="Ainda não há recados nesta batalha. Comente sobre os confrontos."
        analyticsSlug={`batalha-${slug}`}
      />

      {votantes && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          role="dialog"
          aria-modal
          aria-label="Votantes"
          onClick={() => setVotantes(null)}
        >
          <div
            className="max-h-[70vh] w-full max-w-sm overflow-auto rounded-lg border border-cmm-border bg-cmm-card p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl tracking-wide">
              Votos · {votantes.titulo}
            </h3>
            <p className="mt-1 text-xs text-cmm-muted">
              {votantes.pessoas.length}{" "}
              {votantes.pessoas.length === 1 ? "voto" : "votos"}
            </p>
            {votantes.pessoas.length === 0 ? (
              <p className="mt-3 text-sm text-cmm-muted">Nenhum voto ainda.</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {votantes.pessoas.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={perfilHref(p.id)}
                      className="transition hover:text-cmm-red"
                      onClick={() => setVotantes(null)}
                    >
                      {p.nome}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-4 w-full rounded border border-cmm-border py-2 text-sm text-cmm-muted"
              onClick={() => setVotantes(null)}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
