"use client";

import { useCallback, useEffect, useState } from "react";
import { Select } from "@/components/Select";

type Acao = {
  id: string;
  criado_em: string;
  categoria: string;
  acao: string;
  resultado: "sucesso" | "erro";
  ator_tipo: string;
  ator_nome: string | null;
  alvo_rotulo: string | null;
  detalhe: string;
  erro_resumo: string | null;
  erro_detalhe: string | null;
};

type Props = {
  senha: string;
  headersAdmin: (secret: string, json?: boolean) => HeadersInit;
  comSenha: (secret: string, params?: Record<string, string>) => string;
};

const CATEGORIAS = [
  "",
  "auth",
  "perfil",
  "seguranca",
  "voto",
  "comentario",
  "batalha",
  "conta",
  "admin",
];

function rotuloAtor(a: Acao): string {
  if (a.ator_nome) return a.ator_nome;
  if (a.ator_tipo === "dono") return "Master";
  if (a.ator_tipo === "cron") return "Cron";
  if (a.ator_tipo === "anon") return "Anônimo";
  return a.ator_tipo;
}

export function AdminAcoesLog({ senha, comSenha }: Props) {
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [categoria, setCategoria] = useState("");
  const [resultado, setResultado] = useState("");
  const [busca, setBusca] = useState("");
  const [detalheAberto, setDetalheAberto] = useState<string | null>(null);
  const limite = 40;

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const params: Record<string, string> = {
        limite: String(limite),
        offset: String(offset),
        _: String(Date.now()),
      };
      if (categoria) params.categoria = categoria;
      if (resultado) params.resultado = resultado;
      if (busca.trim()) params.busca = busca.trim();

      const res = await fetch(
        `/api/admin/acoes${comSenha(senha, params)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro ?? "Erro ao carregar log.");
        setAcoes([]);
        return;
      }
      setAcoes(data.acoes ?? []);
      setTotal(data.total ?? 0);
    } catch {
      setErro("Erro de rede ao carregar log.");
    } finally {
      setCarregando(false);
    }
  }, [senha, offset, categoria, resultado, busca, comSenha]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <section className="rounded-lg border border-cmm-border bg-cmm-card p-4">
      <h2 className="font-display text-xl tracking-wide">Log de ações</h2>
      <p className="mt-1 text-xs text-cmm-muted">
        Ações de padrinhos e da equipe. Sem dados sigilosos (senhas, tokens,
        e-mails completos).
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <label className="flex flex-col text-xs text-cmm-muted">
          Categoria
          <Select
            value={categoria}
            onChange={(e) => {
              setOffset(0);
              setCategoria(e.target.value);
            }}
            className="mt-0.5 rounded border border-cmm-border bg-cmm-bg px-2 py-1 text-sm text-cmm-text"
          >
            <option value="">Todas</option>
            {CATEGORIAS.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col text-xs text-cmm-muted">
          Resultado
          <Select
            value={resultado}
            onChange={(e) => {
              setOffset(0);
              setResultado(e.target.value);
            }}
            className="mt-0.5 rounded border border-cmm-border bg-cmm-bg px-2 py-1 text-sm text-cmm-text"
          >
            <option value="">Todos</option>
            <option value="sucesso">Sucesso</option>
            <option value="erro">Erro</option>
          </Select>
        </label>
        <label className="flex min-w-[12rem] flex-1 flex-col text-xs text-cmm-muted">
          Busca
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setOffset(0);
                void carregar();
              }
            }}
            placeholder="detalhe, ação, nome…"
            className="mt-0.5 rounded border border-cmm-border bg-cmm-bg px-2 py-1 text-sm text-cmm-text"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setOffset(0);
            void carregar();
          }}
          disabled={carregando}
          className="self-end rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red disabled:opacity-50"
        >
          Filtrar
        </button>
      </div>

      {erro && (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {erro}
        </p>
      )}

      {carregando && acoes.length === 0 ? (
        <p className="mt-4 text-sm text-cmm-muted">Carregando…</p>
      ) : acoes.length === 0 ? (
        <p className="mt-4 text-sm text-cmm-muted">Nenhuma ação registrada.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {acoes.map((a) => (
            <li
              key={a.id}
              className="rounded border border-cmm-border bg-cmm-bg/50 px-3 py-2 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <time
                  className="text-[11px] text-cmm-muted"
                  dateTime={a.criado_em}
                >
                  {new Date(a.criado_em).toLocaleString("pt-BR")}
                </time>
                <span className="rounded bg-cmm-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-cmm-muted">
                  {a.categoria}
                </span>
                <span
                  className={
                    a.resultado === "sucesso"
                      ? "text-emerald-400 text-xs"
                      : "text-red-300 text-xs"
                  }
                >
                  {a.resultado}
                </span>
              </div>
              <p className="mt-1 font-medium text-cmm-text">
                {a.detalhe}
                {a.alvo_rotulo ? (
                  <span className="font-normal text-cmm-muted">
                    {" "}
                    — {a.alvo_rotulo}
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-cmm-muted">
                {rotuloAtor(a)} · <code className="text-[10px]">{a.acao}</code>
              </p>
              {a.resultado === "erro" && (
                <div className="mt-2">
                  {a.erro_resumo && (
                    <p className="text-xs text-red-200">{a.erro_resumo}</p>
                  )}
                  {a.erro_detalhe && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setDetalheAberto((id) =>
                            id === a.id ? null : a.id
                          )
                        }
                        className="mt-1 text-xs text-cmm-red underline hover:no-underline"
                      >
                        {detalheAberto === a.id
                          ? "Ocultar detalhe"
                          : "Ver detalhe do erro"}
                      </button>
                      {detalheAberto === a.id && (
                        <pre className="mt-1 max-h-40 overflow-auto rounded border border-cmm-border bg-cmm-card p-2 text-[11px] text-cmm-muted whitespace-pre-wrap">
                          {a.erro_detalhe}
                        </pre>
                      )}
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {total > limite && (
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          <button
            type="button"
            disabled={offset === 0 || carregando}
            onClick={() => setOffset((o) => Math.max(0, o - limite))}
            className="rounded border border-cmm-border px-3 py-1 text-cmm-muted disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-xs text-cmm-muted">
            {offset + 1}–{Math.min(offset + limite, total)} de {total}
          </span>
          <button
            type="button"
            disabled={offset + limite >= total || carregando}
            onClick={() => setOffset((o) => o + limite)}
            className="rounded border border-cmm-border px-3 py-1 text-cmm-muted disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}