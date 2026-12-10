"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SugestaoDeezer, TipoBuscaDeezer } from "@/lib/deezer-busca";

type Props = {
  tipo: TipoBuscaDeezer;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  label: string;
};

export function DeezerAutocomplete({
  tipo,
  value,
  onChange,
  placeholder,
  label,
}: Props) {
  const listaId = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const [texto, setTexto] = useState(value);
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<SugestaoDeezer[]>([]);
  const [ativo, setAtivo] = useState(0);
  const [estado, setEstado] = useState<"idle" | "buscando" | "vazio" | "erro">(
    "idle"
  );

  useEffect(() => {
    setTexto(value);
  }, [value]);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    }
    window.addEventListener("mousedown", fora);
    return () => window.removeEventListener("mousedown", fora);
  }, []);

  useEffect(() => {
    const termo = texto.trim();
    if (!aberto || termo.length < 2 || termo === value) {
      setItens([]);
      setEstado("idle");
      return;
    }

    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setEstado("buscando");
      try {
        const res = await fetch(
          `/api/deezer/busca?tipo=${tipo}&q=${encodeURIComponent(termo)}`,
          { signal: ctrl.signal }
        );
        const data = (await res.json()) as {
          itens?: SugestaoDeezer[];
          erro?: string;
        };
        if (!res.ok) {
          setItens([]);
          setEstado("erro");
          return;
        }
        const proximos = data.itens ?? [];
        setItens(proximos);
        setAtivo(0);
        setEstado(proximos.length ? "idle" : "vazio");
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        setItens([]);
        setEstado("erro");
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [aberto, texto, tipo, value]);

  function escolher(item: SugestaoDeezer) {
    onChange(item.rotulo);
    setTexto(item.rotulo);
    setAberto(false);
    setItens([]);
  }

  function restaurar() {
    setTexto(value);
    setAberto(false);
    setItens([]);
  }

  return (
    <div ref={caixa} className="relative min-w-0 flex-1">
      <input
        value={texto}
        role="combobox"
        aria-label={label}
        aria-expanded={aberto}
        aria-controls={listaId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={placeholder}
        maxLength={160}
        className="w-full rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
        onFocus={() => setAberto(true)}
        onChange={(e) => {
          const next = e.target.value;
          setTexto(next);
          setAberto(true);
          if (!next.trim()) onChange("");
        }}
        onBlur={() => {
          window.setTimeout(() => {
            if (!caixa.current?.contains(document.activeElement)) restaurar();
          }, 120);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && itens.length) {
            e.preventDefault();
            setAberto(true);
            setAtivo((i) => (i + 1) % itens.length);
          } else if (e.key === "ArrowUp" && itens.length) {
            e.preventDefault();
            setAtivo((i) => (i - 1 + itens.length) % itens.length);
          } else if (e.key === "Enter") {
            if (aberto && itens[ativo]) {
              e.preventDefault();
              escolher(itens[ativo]!);
            } else if (texto.trim() !== value) {
              e.preventDefault();
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            restaurar();
          }
        }}
      />
      {aberto && texto.trim().length >= 2 && texto.trim() !== value && (
        <ul
          id={listaId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-cmm-border bg-cmm-card shadow-red-glow"
        >
          {estado === "buscando" && (
            <li className="px-3 py-2 text-xs text-cmm-muted">Buscando no Deezer…</li>
          )}
          {estado === "vazio" && (
            <li className="px-3 py-2 text-xs text-cmm-muted">
              Nenhum resultado no Deezer.
            </li>
          )}
          {estado === "erro" && (
            <li className="px-3 py-2 text-xs text-cmm-muted">
              Não foi possível buscar no Deezer.
            </li>
          )}
          {itens.map((item, i) => (
            <li key={item.id} role="option" aria-selected={i === ativo}>
              <button
                type="button"
                className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm ${
                  i === ativo ? "bg-cmm-bg text-cmm-text" : "text-cmm-text"
                } hover:bg-cmm-bg`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setAtivo(i)}
                onClick={() => escolher(item)}
              >
                {item.imagem ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imagem}
                    alt=""
                    className="h-8 w-8 shrink-0 rounded object-cover"
                  />
                ) : (
                  <span className="h-8 w-8 shrink-0 rounded bg-cmm-bg" />
                )}
                <span className="min-w-0">
                  <span className="block truncate">{item.rotulo}</span>
                  {item.detalhe && tipo === "musica" && (
                    <span className="block truncate text-xs text-cmm-muted">
                      {item.detalhe}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
