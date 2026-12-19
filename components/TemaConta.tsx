"use client";

import { useEffect, useState } from "react";
import {
  aplicarPreferencia,
  preferenciaAtual,
  type PreferenciaTema,
} from "@/lib/tema";

const OPCOES: { id: PreferenciaTema; label: string; detalhe: string }[] = [
  {
    id: "sistema",
    label: "Seguir o aparelho",
    detalhe: "Usa o tema claro ou escuro do celular ou do computador.",
  },
  { id: "light", label: "Claro", detalhe: "Sempre o tema claro." },
  { id: "dark", label: "Escuro", detalhe: "Sempre o tema escuro." },
];

export function TemaConta() {
  const [pref, setPref] = useState<PreferenciaTema>("sistema");

  useEffect(() => {
    setPref(preferenciaAtual());
    function sincronizar() {
      setPref(preferenciaAtual());
    }
    window.addEventListener("cmm-tema", sincronizar);
    window.addEventListener("storage", sincronizar);
    return () => {
      window.removeEventListener("cmm-tema", sincronizar);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);

  function escolher(proxima: PreferenciaTema) {
    aplicarPreferencia(proxima);
    setPref(proxima);
  }

  return (
    <section
      aria-labelledby="conta-aparencia"
      className="space-y-3 rounded-lg border border-cmm-border bg-cmm-card p-4"
    >
      <div>
        <h2
          id="conta-aparencia"
          className="font-display text-2xl tracking-wide text-cmm-text"
        >
          Aparência
        </h2>
        <p className="mt-1 text-sm text-cmm-muted">
          No primeiro acesso o site segue o tema do aparelho. Você pode mudar
          aqui quando quiser.
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label="Tema do site"
        className="grid gap-2 sm:grid-cols-3"
      >
        {OPCOES.map((opcao) => {
          const ativa = pref === opcao.id;
          return (
            <button
              key={opcao.id}
              type="button"
              role="radio"
              aria-checked={ativa}
              onClick={() => escolher(opcao.id)}
              className={`rounded-lg border px-3 py-2.5 text-left transition ${
                ativa
                  ? "border-cmm-red bg-cmm-red/10 text-cmm-text"
                  : "border-cmm-border text-cmm-muted hover:border-cmm-red/70 hover:text-cmm-text"
              }`}
            >
              <span className="block text-sm font-medium">{opcao.label}</span>
              <span className="mt-0.5 block text-xs text-cmm-muted">
                {opcao.detalhe}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
