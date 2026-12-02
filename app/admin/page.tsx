"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useToast } from "@/components/Toast";

type SyncLog = {
  executado_em: string;
  origem: string;
  novos: number;
  atualizados: number;
  sem_mudanca: number;
  erros: number;
};

type SemCapa = {
  slug: string;
  banda: string;
  album: string;
  episodio: number | null;
};

type PadrinhoAdmin = {
  id: string;
  nome: string;
  telefone_mascarado: string;
  ativo: boolean;
  criado_em: string;
  ultimo_acesso_em: string | null;
  qtd_votos: number;
};

type Aba = "sync" | "capas" | "padrinhos";

export default function AdminPage() {
  const [senha, setSenha] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [aba, setAba] = useState<Aba>("sync");
  const [ultimo, setUltimo] = useState<SyncLog | null>(null);
  const [semCapa, setSemCapa] = useState<SemCapa[]>([]);
  const [semCapaTotal, setSemCapaTotal] = useState(0);
  const [padrinhos, setPadrinhos] = useState<PadrinhoAdmin[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [editNome, setEditNome] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const carregarStatus = useCallback(
    async (secret: string) => {
      const res = await fetch(
        `/api/admin/status?senha=${encodeURIComponent(secret)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.erro ?? "Senha inválida.");
        setUltimo(data.ultimo_sync);
        setSemCapa(data.sem_capa ?? []);
        setSemCapaTotal(
          typeof data.sem_capa_total === "number"
            ? data.sem_capa_total
            : (data.sem_capa ?? []).length
        );
    },
    []
  );

  const carregarPadrinhos = useCallback(async (secret: string) => {
    const res = await fetch(
      `/api/admin/padrinhos?senha=${encodeURIComponent(secret)}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro ?? "Erro ao listar padrinhos.");
    setPadrinhos(data.padrinhos ?? []);
    const nomes: Record<string, string> = {};
    for (const p of data.padrinhos ?? []) nomes[p.id] = p.nome;
    setEditNome(nomes);
  }, []);

  const carregar = useCallback(
    async (secret: string) => {
      setCarregando(true);
      try {
        await carregarStatus(secret);
        await carregarPadrinhos(secret);
        setAutenticado(true);
      } catch (e) {
        toast(e instanceof Error ? e.message : "Erro ao carregar admin.", "erro");
        setAutenticado(false);
      } finally {
        setCarregando(false);
      }
    },
    [carregarStatus, carregarPadrinhos, toast]
  );

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    await carregar(senha);
  }

  async function sincronizar(forcar = false) {
    setSyncing(true);
    try {
      const res = await fetch(
        `/api/admin/sync${forcar ? "?forcar=1" : ""}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-secret": senha,
          },
          body: JSON.stringify({ senha }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Falha na sincronização.", "erro");
        return;
      }
      const r = data.resultado;
      const capasMsg = `Capas novas: ${r.capas_encontradas}/${r.capas_buscadas} · restam ${r.sem_capa_restantes ?? "?"} sem capa`;
      toast(
        r.pulado
          ? `Planilha igual. ${capasMsg}`
          : `Sync: ${r.novos} novos, ${r.atualizados} atualizados. ${capasMsg}`
      );
      await carregar(senha);
    } catch {
      toast("Erro de rede na sincronização.", "erro");
    } finally {
      setSyncing(false);
    }
  }

  async function salvarCapa(slug: string) {
    const capa_url = urls[slug]?.trim();
    if (!capa_url) {
      toast("Cole uma URL de capa.", "erro");
      return;
    }
    try {
      const res = await fetch(`/api/admin/albuns/${slug}/capa`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": senha,
        },
        body: JSON.stringify({ capa_url, senha }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao salvar capa.", "erro");
        return;
      }
      toast("Capa atualizada.");
      setSemCapa((prev) => prev.filter((a) => a.slug !== slug));
      setSemCapaTotal((n) => Math.max(0, n - 1));
    } catch {
      toast("Erro de rede ao salvar capa.", "erro");
    }
  }

  async function patchPadrinho(
    id: string,
    patch: { nome?: string; ativo?: boolean }
  ) {
    try {
      const res = await fetch(`/api/admin/padrinhos/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": senha,
        },
        body: JSON.stringify({ ...patch, senha }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao atualizar.", "erro");
        return;
      }
      toast("Padrinho atualizado.");
      await carregarPadrinhos(senha);
    } catch {
      toast("Erro de rede.", "erro");
    }
  }

  async function removerPadrinho(p: PadrinhoAdmin) {
    if (
      !confirm(
        `Remover ${p.nome}? Isso também apaga os ${p.qtd_votos} voto(s) dele.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/padrinhos/${p.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": senha,
        },
        body: JSON.stringify({ senha }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao remover.", "erro");
        return;
      }
      toast("Padrinho removido.");
      setPadrinhos((prev) => prev.filter((x) => x.id !== p.id));
    } catch {
      toast("Erro de rede ao remover.", "erro");
    }
  }

  function exportarCsv() {
    window.open(
      `/api/admin/padrinhos/export?senha=${encodeURIComponent(senha)}`,
      "_blank"
    );
  }

  const abas: { id: Aba; label: string }[] = [
    { id: "sync", label: "Sincronização" },
    { id: "capas", label: `Capas (${semCapaTotal})` },
    { id: "padrinhos", label: `Padrinhos (${padrinhos.length})` },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-cmm-muted hover:text-cmm-red">
        ← Catálogo
      </Link>
      <h1 className="mt-4 font-display text-4xl tracking-wide">Admin</h1>

      {!autenticado ? (
        <form
          onSubmit={entrar}
          className="mt-6 max-w-sm space-y-3 rounded-lg border border-cmm-border bg-cmm-card p-4"
        >
          <label className="block text-xs text-cmm-muted">
            Senha admin
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
              required
              autoComplete="current-password"
            />
          </label>
          <button
            type="submit"
            disabled={carregando}
            className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
          >
            {carregando ? "…" : "Entrar"}
          </button>
        </form>
      ) : (
        <div className="mt-6 space-y-6">
          <div
            className="flex flex-wrap gap-2 border-b border-cmm-border pb-3"
            role="tablist"
            aria-label="Seções do admin"
          >
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aba === a.id}
                onClick={() => setAba(a.id)}
                className={`rounded px-3 py-1.5 text-sm transition ${
                  aba === a.id
                    ? "bg-cmm-red text-white"
                    : "border border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {aba === "sync" && (
            <section className="rounded-lg border border-cmm-border bg-cmm-card p-4">
              <h2 className="font-display text-xl tracking-wide">
                Sincronização
              </h2>
              {ultimo ? (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-cmm-muted">Última</dt>
                    <dd>
                      {new Date(ultimo.executado_em).toLocaleString("pt-BR")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-cmm-muted">Origem</dt>
                    <dd>{ultimo.origem}</dd>
                  </div>
                  <div>
                    <dt className="text-cmm-muted">Novos</dt>
                    <dd>{ultimo.novos}</dd>
                  </div>
                  <div>
                    <dt className="text-cmm-muted">Atualizados</dt>
                    <dd>{ultimo.atualizados}</dd>
                  </div>
                  <div>
                    <dt className="text-cmm-muted">Sem mudança</dt>
                    <dd>{ultimo.sem_mudanca}</dd>
                  </div>
                  <div>
                    <dt className="text-cmm-muted">Erros</dt>
                    <dd>{ultimo.erros}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-sm text-cmm-muted">
                  Nenhuma sincronização registrada.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void sincronizar(false)}
                  className="rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
                >
                  {syncing ? "Sincronizando…" : "Sincronizar planilha agora"}
                </button>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void sincronizar(true)}
                  className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
                >
                  Forçar (ignorar hash)
                </button>
              </div>
            </section>
          )}

          {aba === "capas" && (
            <section>
              <h2 className="font-display text-xl tracking-wide">
                Álbuns sem capa ({semCapaTotal})
              </h2>
              {semCapaTotal === 0 ? (
                <p className="mt-2 text-sm text-cmm-muted">
                  Todos os álbuns ativos têm capa (ou ainda não houve sync).
                </p>
              ) : (
                <>
                  {semCapaTotal > semCapa.length && (
                    <p className="mt-2 text-xs text-cmm-muted">
                      Mostrando {semCapa.length} de {semCapaTotal} para correção
                      manual. O sync continua preenchendo o restante
                      automaticamente.
                    </p>
                  )}
                  <ul className="mt-4 space-y-3">
                  {semCapa.map((a) => (
                    <li
                      key={a.slug}
                      className="rounded-lg border border-cmm-border bg-cmm-card p-3"
                    >
                      <p className="font-medium">
                        {a.banda} — {a.album}
                        {a.episodio != null && (
                          <span className="ml-2 text-xs text-cmm-muted">
                            Ep. {a.episodio}
                          </span>
                        )}
                      </p>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="url"
                          placeholder="https://… URL da capa"
                          value={urls[a.slug] ?? ""}
                          onChange={(e) =>
                            setUrls((prev) => ({
                              ...prev,
                              [a.slug]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
                          aria-label={`URL da capa de ${a.album}`}
                        />
                        <button
                          type="button"
                          onClick={() => void salvarCapa(a.slug)}
                          className="rounded bg-cmm-red px-3 py-2 text-sm text-white hover:bg-cmm-red-hover"
                        >
                          Salvar capa
                        </button>
                      </div>
                    </li>
                  ))}
                  </ul>
                </>
              )}
            </section>
          )}

          {aba === "padrinhos" && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl tracking-wide">
                  Padrinhos ({padrinhos.length})
                </h2>
                <button
                  type="button"
                  onClick={exportarCsv}
                  className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                >
                  Exportar CSV
                </button>
              </div>
              {padrinhos.length === 0 ? (
                <p className="mt-2 text-sm text-cmm-muted">
                  Nenhum padrinho cadastrado ainda.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {padrinhos.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-lg border border-cmm-border bg-cmm-card p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">
                            {p.nome}{" "}
                            {!p.ativo && (
                              <span className="text-xs text-red-300">
                                (desativado)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-cmm-muted">
                            {p.telefone_mascarado} · {p.qtd_votos} voto(s)
                          </p>
                          <p className="text-[11px] text-cmm-muted">
                            Cadastro:{" "}
                            {new Date(p.criado_em).toLocaleString("pt-BR")}
                            {" · "}
                            Último acesso:{" "}
                            {p.ultimo_acesso_em
                              ? new Date(p.ultimo_acesso_em).toLocaleString(
                                  "pt-BR"
                                )
                              : "—"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void patchPadrinho(p.id, { ativo: !p.ativo })
                            }
                            className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                          >
                            {p.ativo ? "Desativar" : "Reativar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removerPadrinho(p)}
                            className="rounded border border-red-900 px-2 py-1 text-xs text-red-300 hover:border-red-600"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                        <input
                          value={editNome[p.id] ?? p.nome}
                          onChange={(e) =>
                            setEditNome((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
                          aria-label={`Editar nome de ${p.nome}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void patchPadrinho(p.id, {
                              nome: editNome[p.id] ?? p.nome,
                            })
                          }
                          className="rounded bg-cmm-red px-3 py-1.5 text-sm text-white hover:bg-cmm-red-hover"
                        >
                          Salvar nome
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
