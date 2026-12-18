"use client";

import { useCallback, useEffect, useState } from "react";
import type { NotaCaster } from "@/lib/casters";

type Linha = {
  key: string;
  nome: string;
  nota: string;
  padrinho_id: string | null;
};

type Sugestao = { id: string; nome: string; nickname: string | null };

function novaLinha(): Linha {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nome: "",
    nota: "",
    padrinho_id: null,
  };
}

function deNotas(notas: NotaCaster[]): Linha[] {
  if (!notas.length) return [novaLinha()];
  return notas.map((n) => ({
    key: n.id,
    nome: n.nome,
    nota: String(n.nota),
    padrinho_id: n.padrinho_id,
  }));
}

export function AlbumCastersAdmin({
  slug,
  senha,
  onMediaAtualizada,
  onErro,
}: {
  slug: string;
  senha: string;
  onMediaAtualizada?: (media: number | null) => void;
  onErro: (mensagem: string) => void;
}) {
  const [linhas, setLinhas] = useState<Linha[]>([novaLinha()]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [buscaKey, setBuscaKey] = useState<string | null>(null);
  const [buscaQ, setBuscaQ] = useState("");
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch(
        `/api/admin/albuns/${encodeURIComponent(slug)}/casters?senha=${encodeURIComponent(senha)}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Erro ao carregar casters.");
      setLinhas(deNotas(json.notas ?? []));
    } catch (e) {
      onErro(e instanceof Error ? e.message : "Erro ao carregar casters.");
    } finally {
      setCarregando(false);
    }
  }, [slug, senha, onErro]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (!buscaKey || buscaQ.trim().length < 2) {
      setSugestoes([]);
      return;
    }
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/admin/casters/buscar?q=${encodeURIComponent(buscaQ.trim())}&senha=${encodeURIComponent(senha)}`
        );
        const json = await res.json();
        if (res.ok) setSugestoes(json.padrinhos ?? []);
      } catch {
        setSugestoes([]);
      }
    }, 220);
    return () => window.clearTimeout(t);
  }, [buscaKey, buscaQ, senha]);

  function atualizar(key: string, patch: Partial<Linha>) {
    setLinhas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l))
    );
  }

  async function salvar() {
    setSalvando(true);
    try {
      const notas = linhas
        .filter((l) => l.nome.trim() || l.nota.trim())
        .map((l) => ({
          nome: l.nome.trim(),
          nota: Number(String(l.nota).replace(",", ".")),
          padrinho_id: l.padrinho_id,
          origem: "manual" as const,
        }));

      const res = await fetch(
        `/api/admin/albuns/${encodeURIComponent(slug)}/casters`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ senha, notas }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.erro ?? "Erro ao salvar casters.");
      setLinhas(deNotas(json.notas ?? []));
      onMediaAtualizada?.(
        json.media != null ? Number(json.media) : null
      );
    } catch (e) {
      onErro(e instanceof Error ? e.message : "Erro ao salvar casters.");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <p className="text-xs text-cmm-muted">Carregando notas dos casters…</p>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-cmm-border bg-cmm-bg/40 p-3">
      <div>
        <h3 className="font-display text-base tracking-wide text-cmm-text">
          Notas dos casters
        </h3>
        <p className="mt-0.5 text-[11px] text-cmm-muted">
          Pode ser só nome (texto) ou já vinculado a um padrinho. Depois dá
          para mesclar texto → padrinho aqui (busca) ou no admin de padrinhos
          (“Mesclar órfãs”). Vincular marca a flag de caster; a média atualiza
          a nota do podcast.
        </p>
      </div>

      <ul className="space-y-2">
        {linhas.map((l) => (
          <li
            key={l.key}
            className="grid gap-2 rounded border border-cmm-border/80 bg-cmm-card/40 p-2 sm:grid-cols-[1fr_5.5rem_auto]"
          >
            <div className="relative min-w-0">
              <input
                value={l.nome}
                onChange={(e) => {
                  atualizar(l.key, {
                    nome: e.target.value,
                    // Digitar de novo solta o vínculo (vira texto puro de novo)
                    padrinho_id: null,
                  });
                  setBuscaKey(l.key);
                  setBuscaQ(e.target.value);
                }}
                onFocus={() => {
                  setBuscaKey(l.key);
                  setBuscaQ(l.nome);
                }}
                placeholder="Nome ou buscar padrinho para vincular…"
                className="w-full rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm text-cmm-text"
                autoComplete="off"
              />
              {l.padrinho_id ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="text-[10px] text-cmm-red">
                    Vinculado a padrinho
                  </p>
                  <button
                    type="button"
                    className="text-[10px] text-cmm-muted underline hover:text-cmm-red"
                    onClick={() =>
                      atualizar(l.key, { padrinho_id: null })
                    }
                  >
                    Desvincular
                  </button>
                </div>
              ) : (
                <p className="mt-0.5 text-[10px] text-cmm-muted">
                  Texto puro — escolha um padrinho na lista para mesclar
                </p>
              )}
              {buscaKey === l.key && sugestoes.length > 0 ? (
                <ul className="absolute z-20 mt-1 max-h-40 w-full overflow-y-auto rounded border border-cmm-border bg-cmm-card shadow-lg">
                  {sugestoes.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="block w-full px-2 py-1.5 text-left text-sm text-cmm-text hover:bg-cmm-bg"
                        onClick={() => {
                          atualizar(l.key, {
                            nome: s.nome,
                            padrinho_id: s.id,
                          });
                          setBuscaKey(null);
                          setSugestoes([]);
                        }}
                      >
                        Vincular: {s.nome}
                        {s.nickname ? (
                          <span className="text-cmm-muted">
                            {" "}
                            (@{s.nickname})
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <input
              type="number"
              min={0}
              max={10}
              step={0.1}
              value={l.nota}
              onChange={(e) => atualizar(l.key, { nota: e.target.value })}
              placeholder="Nota"
              className="w-full rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm text-cmm-text"
            />
            <button
              type="button"
              onClick={() =>
                setLinhas((prev) =>
                  prev.length <= 1
                    ? [novaLinha()]
                    : prev.filter((x) => x.key !== l.key)
                )
              }
              className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
            >
              Remover
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setLinhas((prev) => [...prev, novaLinha()])}
          className="rounded border border-cmm-border px-2.5 py-1.5 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
        >
          + Caster
        </button>
        <button
          type="button"
          disabled={salvando}
          onClick={() => void salvar()}
          className="rounded bg-cmm-red px-2.5 py-1.5 text-xs text-white hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {salvando ? "Salvando…" : "Salvar casters"}
        </button>
      </div>
    </div>
  );
}
