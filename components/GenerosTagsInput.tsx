"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

const MAX_GENEROS = 10;

function normalizarLista(valores: string[]): string[] {
  const out: string[] = [];
  const vistos = new Set<string>();
  for (const bruto of valores) {
    const nome = bruto.trim().slice(0, 80);
    if (!nome) continue;
    const chave = nome.toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    out.push(nome);
    if (out.length >= MAX_GENEROS) break;
  }
  return out;
}

export function GenerosTagsInput({
  value,
  onChange,
  sugestoes,
  disabled,
  className,
}: {
  value: string[];
  onChange: (generos: string[]) => void;
  sugestoes: string[];
  disabled?: boolean;
  className?: string;
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [destaque, setDestaque] = useState(0);

  const selecionados = useMemo(
    () => new Set(value.map((g) => g.toLowerCase())),
    [value]
  );

  const filtradas = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return sugestoes
      .filter((g) => !selecionados.has(g.toLowerCase()))
      .filter((g) => (q ? g.toLowerCase().includes(q) : true))
      .slice(0, 8);
  }, [sugestoes, selecionados, texto]);

  useEffect(() => {
    setDestaque(0);
  }, [filtradas]);

  function adicionar(...nomes: string[]) {
    if (disabled) return;
    const next = normalizarLista([...value, ...nomes]);
    onChange(next);
    setTexto("");
    setAberto(false);
    inputRef.current?.focus();
  }

  function remover(nome: string) {
    if (disabled) return;
    onChange(value.filter((g) => g.toLowerCase() !== nome.toLowerCase()));
  }

  function confirmarTexto() {
    const partes = texto.split(",").map((p) => p.trim()).filter(Boolean);
    if (!partes.length) return;
    adicionar(...partes);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "," || e.key === "Enter") {
      e.preventDefault();
      if (aberto && filtradas[destaque] && e.key === "Enter" && !texto.includes(",")) {
        adicionar(filtradas[destaque]!);
        return;
      }
      confirmarTexto();
      return;
    }
    if (e.key === "Backspace" && !texto && value.length) {
      e.preventDefault();
      remover(value[value.length - 1]!);
      return;
    }
    if (e.key === "ArrowDown" && filtradas.length) {
      e.preventDefault();
      setAberto(true);
      setDestaque((i) => Math.min(i + 1, filtradas.length - 1));
      return;
    }
    if (e.key === "ArrowUp" && filtradas.length) {
      e.preventDefault();
      setDestaque((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Escape") {
      setAberto(false);
    }
  }

  return (
    <div className={`min-w-0 max-w-full ${className ?? ""}`}>
      <div
        className={`mt-1 flex min-h-[2.5rem] min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded border border-cmm-border bg-cmm-card px-2 py-1.5 ${
          disabled ? "opacity-60" : ""
        }`}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((g) => (
          <span
            key={g.toLowerCase()}
            className="inline-flex items-center gap-1 rounded bg-cmm-red/15 px-2 py-0.5 text-xs text-cmm-red"
          >
            {g}
            {!disabled && (
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  remover(g);
                }}
                className="text-cmm-red/80 hover:text-cmm-red"
                aria-label={`Remover gênero ${g}`}
              >
                ×
              </button>
            )}
          </span>
        ))}
        <input
          ref={inputRef}
          value={texto}
          disabled={disabled || value.length >= MAX_GENEROS}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw.includes(",")) {
              const partes = raw.split(",");
              const completo = partes.slice(0, -1);
              const resto = partes[partes.length - 1] ?? "";
              if (completo.some((p) => p.trim())) {
                adicionar(...completo);
              }
              setTexto(resto);
              setAberto(true);
              return;
            }
            setTexto(raw);
            setAberto(true);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setAberto(true)}
          onBlur={() => {
            window.setTimeout(() => {
              setAberto(false);
              if (texto.trim()) confirmarTexto();
            }, 120);
          }}
          placeholder={
            value.length
              ? "Outro gênero…"
              : "Digite e separe com vírgula"
          }
          className="min-w-[8rem] flex-1 bg-transparent py-0.5 text-sm text-cmm-text outline-none placeholder:text-cmm-muted/60"
          role="combobox"
          aria-expanded={aberto && filtradas.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
        />
      </div>
      {aberto && filtradas.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded border border-cmm-border bg-cmm-card py-1 shadow-lg"
        >
          {filtradas.map((g, i) => (
            <li key={g.toLowerCase()} role="option" aria-selected={i === destaque}>
              <button
                type="button"
                className={`block w-full px-3 py-1.5 text-left text-sm ${
                  i === destaque
                    ? "bg-cmm-red/15 text-cmm-red"
                    : "text-cmm-text hover:bg-cmm-bg"
                }`}
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  adicionar(g);
                }}
                onMouseEnter={() => setDestaque(i)}
              >
                {g}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-[11px] text-cmm-muted">
        Separe com vírgula para criar tags. Sugestões vêm só de gêneros já
        usados em outros álbuns.
      </p>
    </div>
  );
}
