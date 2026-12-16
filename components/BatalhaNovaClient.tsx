"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ITENS_POR_BATALHA } from "@/lib/batalhas";
import { PAGE_SHELL } from "@/lib/page-shell";
import { useToast } from "./Toast";

type ItemForm = { titulo: string; imagem_url: string };

function defaultEncerramento(): string {
  const d = new Date();
  d.setDate(d.getDate() + 9); // 3 rodadas × 3 dias
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function BatalhaNovaClient() {
  const router = useRouter();
  const { toast } = useToast();
  const [titulo, setTitulo] = useState("");
  const [encerramento, setEncerramento] = useState(defaultEncerramento);
  const [itens, setItens] = useState<ItemForm[]>(() =>
    Array.from({ length: ITENS_POR_BATALHA }, () => ({
      titulo: "",
      imagem_url: "",
    }))
  );
  const [salvando, setSalvando] = useState(false);

  const preenchidos = useMemo(
    () => itens.filter((i) => i.titulo.trim()).length,
    [itens]
  );

  function atualizarItem(i: number, patch: Partial<ItemForm>) {
    setItens((prev) =>
      prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it))
    );
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (preenchidos !== ITENS_POR_BATALHA) {
      toast(`Preencha os ${ITENS_POR_BATALHA} itens.`, "erro");
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch("/api/batalhas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo,
          encerramento_em: new Date(encerramento).toISOString(),
          itens: itens.map((it) => ({
            titulo: it.titulo.trim(),
            imagem_url: it.imagem_url.trim() || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao criar batalha.", "erro");
        return;
      }
      toast("Batalha criada!");
      router.push(`/batalhas/${data.batalha.slug}`);
      router.refresh();
    } catch {
      toast("Falha de rede ao criar batalha.", "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      <Link
        href="/batalhas"
        className="text-sm text-cmm-muted hover:text-cmm-red"
      >
        ← Batalhas
      </Link>
      <h1 className="mt-4 font-display text-4xl tracking-wide">
        Nova batalha
      </h1>
      <p className="mt-1 text-sm text-cmm-muted">
        {ITENS_POR_BATALHA} itens · prazo dividido em 3 rodadas iguais (quartas,
        semi, final). Itens são embaralhados ao criar.
      </p>

      <form onSubmit={enviar} className="mt-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs text-cmm-muted sm:col-span-2">
            Título
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
              minLength={3}
              maxLength={120}
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
              placeholder="Ex.: Melhor riff dos anos 80"
            />
          </label>
          <label className="block text-xs text-cmm-muted">
            Encerramento
            <input
              type="datetime-local"
              value={encerramento}
              onChange={(e) => setEncerramento(e.target.value)}
              required
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-card px-3 py-2 text-sm text-cmm-text"
            />
          </label>
          <div className="flex items-end text-sm text-cmm-muted">
            {preenchidos}/{ITENS_POR_BATALHA} itens
          </div>
        </div>

        <div className="space-y-3">
          {itens.map((it, i) => (
            <div
              key={i}
              className="rounded-lg border border-cmm-border bg-cmm-card p-3"
            >
              <p className="text-xs font-medium text-cmm-muted">
                Item {i + 1}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  value={it.titulo}
                  onChange={(e) =>
                    atualizarItem(i, { titulo: e.target.value })
                  }
                  required
                  maxLength={200}
                  placeholder="Música, banda, álbum…"
                  className="rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
                  aria-label={`Título do item ${i + 1}`}
                />
                <input
                  value={it.imagem_url}
                  onChange={(e) =>
                    atualizarItem(i, { imagem_url: e.target.value })
                  }
                  type="url"
                  placeholder="URL da imagem (opcional)"
                  className="rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
                  aria-label={`Imagem do item ${i + 1}`}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={salvando || preenchidos !== ITENS_POR_BATALHA}
            className="rounded bg-cmm-red px-5 py-2.5 text-sm font-medium text-white hover:bg-cmm-red-hover disabled:opacity-50"
          >
            {salvando ? "Criando…" : "Criar batalha"}
          </button>
          <Link
            href="/batalhas"
            className="rounded border border-cmm-border px-5 py-2.5 text-sm text-cmm-muted hover:text-cmm-text"
          >
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
}
