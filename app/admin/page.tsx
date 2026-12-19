"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AdminAcoesLog } from "@/components/AdminAcoesLog";
import {
  AlbumAdminEditor,
  type AlbumEditavel,
} from "@/components/AlbumAdminEditor";
import {
  AlbumAdminLista,
  type DirecaoOrdem,
  type OrdemAlbumAdmin,
} from "@/components/AlbumAdminLista";
import { useToast } from "@/components/Toast";
import { PAGE_SHELL } from "@/lib/page-shell";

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

type AlbumAdmin = AlbumEditavel;

type PapelPadrinho = "admin" | "editor";

type PadrinhoAdmin = {
  id: string;
  nome: string;
  telefone_mascarado: string;
  ativo: boolean;
  criado_em: string;
  ultimo_acesso_em: string | null;
  qtd_votos: number;
  papel?: PapelPadrinho | null;
  eh_caster?: boolean;
};

type BatalhaAdmin = {
  id: string;
  slug: string;
  titulo: string;
  status: string;
  rodada_atual: number;
  encerramento_em: string;
  criado_em: string;
  criador_nome: string;
};

type Aba = "sync" | "capas" | "padrinhos" | "batalhas" | "acoes";
type NivelAdmin = "dono" | "admin" | "editor";

const ALBUNS_PAGE_SIZE = 50;

/** Planilha do podcast parou de ser atualizada — sync oculto/desligado por ora. */
const SYNC_PLANILHA_HABILITADA = false;

function ehGestao(nivel: NivelAdmin) {
  return nivel === "dono" || nivel === "admin";
}

function comSenha(secret: string, params: Record<string, string> = {}) {
  const q = new URLSearchParams(params);
  if (secret) q.set("senha", secret);
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}

function headersAdmin(secret: string, json = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  if (secret) headers["x-admin-secret"] = secret;
  return headers;
}

export default function AdminPage() {
  const [senha, setSenha] = useState("");
  const [codigoTotp, setCodigoTotp] = useState("");
  const [precisaStepup, setPrecisaStepup] = useState(false);
  const [stepupPapel, setStepupPapel] = useState<NivelAdmin | null>(null);
  const [stepupErro, setStepupErro] = useState<string | null>(null);
  const [autenticado, setAutenticado] = useState(false);
  const [nivel, setNivel] = useState<NivelAdmin>("dono");
  const [checandoSessao, setChecandoSessao] = useState(true);
  const [mostrarSenhaDono, setMostrarSenhaDono] = useState(false);
  const [aba, setAba] = useState<Aba>("capas");
  const [ultimo, setUltimo] = useState<SyncLog | null>(null);
  const [semCapa, setSemCapa] = useState<SemCapa[]>([]);
  const [semCapaTotal, setSemCapaTotal] = useState(0);
  const [padrinhos, setPadrinhos] = useState<PadrinhoAdmin[]>([]);
  const [batalhas, setBatalhas] = useState<BatalhaAdmin[]>([]);
  const [editBatalhaTitulo, setEditBatalhaTitulo] = useState<
    Record<string, string>
  >({});
  const [carregando, setCarregando] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncLog, setSyncLog] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [editNome, setEditNome] = useState<Record<string, string>>({});
  const [buscaCapa, setBuscaCapa] = useState("");
  const [listaAlbuns, setListaAlbuns] = useState<AlbumAdmin[]>([]);
  const [albunsTotal, setAlbunsTotal] = useState(0);
  const [albunsPage, setAlbunsPage] = useState(1);
  const [albunsOrdem, setAlbunsOrdem] =
    useState<OrdemAlbumAdmin>("episodio");
  const [albunsDir, setAlbunsDir] = useState<DirecaoOrdem>("desc");
  const [buscandoCapa, setBuscandoCapa] = useState(false);
  const [slugEditando, setSlugEditando] = useState<string | null>(null);
  const [modalCadastrar, setModalCadastrar] = useState(false);
  const [montado, setMontado] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!modalCadastrar) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setModalCadastrar(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalCadastrar]);

  const carregarStatus = useCallback(
    async (secret: string) => {
      const res = await fetch(
        `/api/admin/status${comSenha(secret, { _: String(Date.now()) })}`,
        { cache: "no-store" }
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
      `/api/admin/padrinhos${comSenha(secret, { _: String(Date.now()) })}`,
      { cache: "no-store", headers: { Pragma: "no-cache" } }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro ?? "Erro ao listar padrinhos.");
    setPadrinhos(data.padrinhos ?? []);
    const nomes: Record<string, string> = {};
    for (const p of data.padrinhos ?? []) nomes[p.id] = p.nome;
    setEditNome(nomes);
  }, []);

  const carregarBatalhas = useCallback(async (secret: string) => {
    const res = await fetch(
      `/api/admin/batalhas${comSenha(secret, { _: String(Date.now()) })}`,
      { cache: "no-store", headers: { Pragma: "no-cache" } }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro ?? "Erro ao listar batalhas.");
    setBatalhas(data.batalhas ?? []);
    const titulos: Record<string, string> = {};
    for (const b of data.batalhas ?? []) titulos[b.slug] = b.titulo;
    setEditBatalhaTitulo(titulos);
  }, []);

  const carregarAlbuns = useCallback(
    async (
      secret: string,
      opts?: {
        busca?: string;
        page?: number;
        ordem?: OrdemAlbumAdmin;
        dir?: DirecaoOrdem;
        silencioso?: boolean;
      }
    ) => {
      const page = opts?.page ?? 1;
      const busca = (opts?.busca ?? "").trim();
      const ordem = opts?.ordem ?? "episodio";
      const dir = opts?.dir ?? "desc";
      if (!opts?.silencioso) setBuscandoCapa(true);
      try {
        const params: Record<string, string> = {
          page: String(page),
          pageSize: String(ALBUNS_PAGE_SIZE),
          ordem,
          dir,
          _: String(Date.now()),
        };
        if (busca) params.busca = busca;
        const res = await fetch(`/api/admin/albuns${comSenha(secret, params)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          if (!opts?.silencioso) {
            toast(data.erro ?? "Erro ao carregar álbuns.", "erro");
          }
          return;
        }
        setListaAlbuns((data.albuns ?? []) as AlbumAdmin[]);
        setAlbunsTotal(Number(data.total ?? 0));
        setAlbunsPage(Number(data.page ?? page));
        if (data.ordem) setAlbunsOrdem(data.ordem as OrdemAlbumAdmin);
        if (data.dir === "asc" || data.dir === "desc") setAlbunsDir(data.dir);
        setSlugEditando(null);
      } catch {
        if (!opts?.silencioso) toast("Erro de rede ao carregar álbuns.", "erro");
      } finally {
        if (!opts?.silencioso) setBuscandoCapa(false);
      }
    },
    [toast]
  );

  const carregar = useCallback(
    async (secret: string, acesso: NivelAdmin = "dono") => {
      setCarregando(true);
      try {
        await carregarStatus(secret);
        if (ehGestao(acesso)) await carregarPadrinhos(secret);
        await carregarBatalhas(secret);
        await carregarAlbuns(secret, { page: 1, silencioso: true });
        setNivel(acesso);
        setAba(
          SYNC_PLANILHA_HABILITADA && ehGestao(acesso) ? "sync" : "capas"
        );
        setAutenticado(true);
        setMostrarSenhaDono(false);
        return true;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Erro ao carregar admin.", "erro");
        if (acesso === "dono") setAutenticado(false);
        return false;
      } finally {
        setCarregando(false);
      }
    },
    [carregarStatus, carregarPadrinhos, carregarBatalhas, carregarAlbuns, toast]
  );

  useEffect(() => {
    if (!autenticado) return;
    const termo = buscaCapa.trim();
    const timer = window.setTimeout(() => {
      void carregarAlbuns(senha, {
        busca: termo,
        page: 1,
        ordem: albunsOrdem,
        dir: albunsDir,
        silencioso: true,
      });
    }, 280);
    return () => window.clearTimeout(timer);
    // Ordenação muda via clique e recarrega na hora; aqui só a busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- evita refetch ao ordenar
  }, [buscaCapa, autenticado, senha, carregarAlbuns]);

  useEffect(() => {
    let ativo = true;
    void fetch("/api/admin/sessao", { cache: "no-store" })
      .then((res) => res.json())
      .then(async (data) => {
        if (!ativo) return;
        const papel: NivelAdmin | null =
          data.papel === "admin" || data.papel === "editor"
            ? data.papel
            : null;
        if (papel && data.precisa_stepup) {
          setPrecisaStepup(true);
          setStepupPapel(papel);
          if (!data.tem_senha || !data.totp_ativo) {
            setStepupErro(
              "Staff precisa de senha e Google Authenticator ativos em Segurança."
            );
          }
          return;
        }
        if (!data?.admin || !papel) return;
        setNivel(papel);
        setAba(
          SYNC_PLANILHA_HABILITADA && ehGestao(papel) ? "sync" : "capas"
        );
        setAutenticado(true);
        await carregar("", papel);
      })
      .catch(() => undefined)
      .finally(() => {
        if (ativo) setChecandoSessao(false);
      });
    return () => {
      ativo = false;
    };
  }, [carregar]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    await carregar(senha, "dono");
  }

  async function confirmarStepup(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setStepupErro(null);
    try {
      const res = await fetch("/api/admin/stepup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senha, codigo: codigoTotp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStepupErro(data.erro ?? "Não foi possível confirmar.");
        return;
      }
      const papel: NivelAdmin =
        data.papel === "admin" || data.papel === "editor"
          ? data.papel
          : stepupPapel ?? "editor";
      setPrecisaStepup(false);
      setNivel(papel);
      setAba(SYNC_PLANILHA_HABILITADA && ehGestao(papel) ? "sync" : "capas");
      setAutenticado(true);
      await carregar("", papel);
    } catch {
      setStepupErro("Falha ao confirmar o acesso.");
    } finally {
      setCarregando(false);
    }
  }

  async function sincronizar(forcar = false) {
    if (!SYNC_PLANILHA_HABILITADA) {
      toast("Sincronização com a planilha está desativada por ora.", "erro");
      return;
    }
    setSyncing(true);
    setSyncLog(null);
    try {
      const res = await fetch(
        `/api/admin/sync${forcar ? "?forcar=1" : ""}`,
        {
          method: "POST",
          headers: headersAdmin(senha, true),
          body: JSON.stringify(senha ? { senha } : {}),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSyncLog(
          JSON.stringify(
            { erro: data.erro ?? "Falha na sincronização.", data },
            null,
            2
          )
        );
        toast(data.erro ?? "Falha na sincronização.", "erro");
        return;
      }
      const r = data.resultado;
      setSyncLog(JSON.stringify(r, null, 2));
      const capasMsg = `Capas: ${r.capas_encontradas}/${r.capas_buscadas} (restam ${r.sem_capa_restantes ?? "?"})`;
      const metaDet = r.detalhes?.metadata as
        | { novos_ano?: number; novos_genero?: number; lotes?: number }
        | undefined;
      const metaMsg = `Meta: +${metaDet?.novos_ano ?? "?"} anos · +${metaDet?.novos_genero ?? "?"} gêneros em ${r.metadata_buscada ?? 0} álbuns (${metaDet?.lotes ?? "?"} lotes; restam ${r.sem_metadata_restantes ?? "?"})`;
      toast(
        r.pulado
          ? `Planilha igual. ${capasMsg} · ${metaMsg}`
          : `Sync: ${r.novos} novos, ${r.atualizados} atualizados. ${capasMsg} · ${metaMsg}`
      );
      await carregar(senha);
    } catch (e) {
      const detalhe = {
        erro:
          "Falha de rede ou timeout da função na Vercel (sync longo com Deezer).",
        dica: "Rode `npm run sync` localmente para enriquecer metadados em lote; no admin use sync só para planilha/capas leves.",
        causa: e instanceof Error ? e.message : String(e),
      };
      setSyncLog(JSON.stringify(detalhe, null, 2));
      toast("Timeout/rede no sync. Veja o log abaixo.", "erro");
    } finally {
      setSyncing(false);
    }
  }

  function albumSalvo(salvo: AlbumAdmin, slugAnterior: string) {
    toast("Álbum atualizado.");
    setListaAlbuns((prev) =>
      prev.map((a) => (a.slug === slugAnterior ? salvo : a))
    );
    setSlugEditando(null);
    if (salvo.capa_url) {
      setSemCapa((prev) => prev.filter((a) => a.slug !== slugAnterior));
    } else {
      setSemCapa((prev) =>
        prev.map((a) =>
          a.slug === slugAnterior
            ? {
                ...a,
                slug: salvo.slug,
                banda: salvo.banda,
                album: salvo.album,
                episodio: salvo.episodio,
              }
            : a
        )
      );
    }
    void carregarStatus(senha).catch(() => undefined);
  }

  async function abrirAlbum(slug: string) {
    try {
      const res = await fetch(
        `/api/admin/albuns/${encodeURIComponent(slug)}${comSenha(senha)}`
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao abrir álbum.", "erro");
        return;
      }
      const album = data.album as AlbumAdmin;
      setAba("capas");
      setBuscaCapa(album.slug);
      setAlbunsPage(1);
      await carregarAlbuns(senha, {
        busca: album.slug,
        page: 1,
        ordem: albunsOrdem,
        dir: albunsDir,
      });
      setSlugEditando(album.slug);
    } catch {
      toast("Erro de rede ao abrir álbum.", "erro");
    }
  }

  async function salvarCapa(slug: string, opts?: { limpar?: boolean }) {
    const capa_url = opts?.limpar ? "" : urls[slug]?.trim();
    if (!opts?.limpar && !capa_url) {
      toast("Cole uma URL de capa.", "erro");
      return;
    }
    try {
      const res = await fetch(`/api/admin/albuns/${encodeURIComponent(slug)}/capa`, {
        method: "PATCH",
        headers: headersAdmin(senha, true),
        body: JSON.stringify({
          capa_url: capa_url || "",
          ...(senha ? { senha } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao salvar capa.", "erro");
        return;
      }
      toast(opts?.limpar ? "Capa removida." : "Capa atualizada.");
      setSemCapa((prev) => prev.filter((a) => a.slug !== slug));
      if (!opts?.limpar) {
        setSemCapaTotal((n) => Math.max(0, n - 1));
      } else {
        setSemCapaTotal((n) => n + 1);
      }
      setListaAlbuns((prev) =>
        prev.map((a) =>
          a.slug === slug
            ? {
                ...a,
                capa_url: opts?.limpar ? null : capa_url || null,
                capa_fonte: opts?.limpar ? null : "manual",
              }
            : a
        )
      );
      if (opts?.limpar) {
        setUrls((prev) => ({ ...prev, [slug]: "" }));
      }
    } catch {
      toast("Erro de rede ao salvar capa.", "erro");
    }
  }

  async function patchPadrinho(
    id: string,
    patch: { nome?: string; ativo?: boolean; eh_caster?: boolean }
  ) {
    try {
      const res = await fetch(`/api/admin/padrinhos/${id}`, {
        method: "PATCH",
        headers: headersAdmin(senha, true),
        body: JSON.stringify({ ...patch, ...(senha ? { senha } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao atualizar.", "erro");
        return;
      }
      toast(
        patch.eh_caster != null
          ? patch.eh_caster
            ? "Marcado como caster."
            : "Flag de caster removida."
          : "Padrinho atualizado."
      );
      await carregarPadrinhos(senha);
    } catch {
      toast("Erro de rede.", "erro");
    }
  }

  async function mesclarCasterOrfa(p: PadrinhoAdmin) {
    try {
      const preview = await fetch(
        `/api/admin/padrinhos/${p.id}/mesclar-caster${comSenha(senha)}`,
        { cache: "no-store" }
      );
      const prevJson = await preview.json();
      if (!preview.ok) {
        toast(prevJson.erro ?? "Erro ao buscar notas órfãs.", "erro");
        return;
      }
      const qtdOrfas = (prevJson.orfas ?? []).length as number;
      if (qtdOrfas === 0) {
        toast(`Nenhuma nota de texto puro bate com “${p.nome}”.`);
        return;
      }
      const ok = window.confirm(
        `Mesclar ${qtdOrfas} nota(s) de caster em texto puro com ${p.nome}?`
      );
      if (!ok) return;

      const res = await fetch(`/api/admin/padrinhos/${p.id}/mesclar-caster`, {
        method: "POST",
        headers: headersAdmin(senha, true),
        body: JSON.stringify({ ...(senha ? { senha } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao mesclar.", "erro");
        return;
      }
      const msg =
        data.qtd > 0
          ? `Mescladas ${data.qtd} nota(s).${
              data.ignoradas
                ? ` ${data.ignoradas} ignorada(s) (já havia nota neste álbum).`
                : ""
            }`
          : "Nada para mesclar.";
      toast(msg);
      await carregarPadrinhos(senha);
    } catch {
      toast("Erro de rede ao mesclar caster.", "erro");
    }
  }

  async function definirPapel(p: PadrinhoAdmin, papel: PapelPadrinho | null) {
    try {
      const res = await fetch(`/api/admin/padrinhos/${p.id}/admin`, {
        method: "PATCH",
        headers: headersAdmin(senha, true),
        body: JSON.stringify({ papel, ...(senha ? { senha } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao atualizar o papel.", "erro");
        return;
      }
      toast(
        papel == null
          ? "Papel removido."
          : papel === "admin"
            ? "Padrinho agora é admin."
            : "Padrinho agora é editor."
      );
      await carregarPadrinhos(senha);
    } catch {
      toast("Erro de rede ao atualizar o papel.", "erro");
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
        headers: headersAdmin(senha, true),
        body: JSON.stringify(senha ? { senha } : {}),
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
      `/api/admin/padrinhos/export${comSenha(senha)}`,
      "_blank"
    );
  }

  async function salvarBatalhaTitulo(slug: string) {
    const titulo = editBatalhaTitulo[slug]?.trim();
    if (!titulo) {
      toast("Informe um título.", "erro");
      return;
    }
    try {
      const res = await fetch(`/api/batalhas/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: headersAdmin(senha, true),
        body: JSON.stringify({ titulo, ...(senha ? { senha } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao atualizar.", "erro");
        return;
      }
      toast("Batalha atualizada.");
      await carregarBatalhas(senha);
    } catch {
      toast("Erro de rede.", "erro");
    }
  }

  async function removerBatalha(b: BatalhaAdmin) {
    if (!confirm(`Excluir a batalha “${b.titulo}”?`)) return;
    try {
      const res = await fetch(`/api/batalhas/${encodeURIComponent(b.slug)}`, {
        method: "DELETE",
        headers: headersAdmin(senha, true),
        body: JSON.stringify(senha ? { senha } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao excluir.", "erro");
        return;
      }
      toast("Batalha excluída.");
      setBatalhas((prev) => prev.filter((x) => x.id !== b.id));
    } catch {
      toast("Erro de rede ao excluir.", "erro");
    }
  }

  async function adiantarBatalha(b: BatalhaAdmin) {
    if (b.status !== "ativa") {
      toast("Batalha já encerrada.", "erro");
      return;
    }
    const ok = confirm(
      b.rodada_atual >= 3
        ? `Encerrar a final de “${b.titulo}” com os votos atuais?`
        : `Adiantar a próxima rodada de “${b.titulo}”?`
    );
    if (!ok) return;
    try {
      const res = await fetch(
        `/api/batalhas/${encodeURIComponent(b.slug)}/avancar`,
        {
          method: "POST",
          headers: headersAdmin(senha, true),
          body: JSON.stringify(senha ? { senha } : {}),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast(data.erro ?? "Erro ao adiantar.", "erro");
        return;
      }
      toast(data.mensagem ?? "Rodada adiantada.");
      await carregarBatalhas(senha);
    } catch {
      toast("Erro de rede ao adiantar.", "erro");
    }
  }

  const ehMaster = nivel === "dono";
  const abas: { id: Aba; label: string }[] = [
    ...(SYNC_PLANILHA_HABILITADA && ehGestao(nivel)
      ? [{ id: "sync" as const, label: "Sincronização" }]
      : []),
    { id: "capas", label: `Álbuns (${semCapaTotal} sem capa)` },
    ...(ehGestao(nivel)
      ? [{ id: "padrinhos" as const, label: `Padrinhos (${padrinhos.length})` }]
      : []),
    { id: "batalhas", label: `Batalhas (${batalhas.length})` },
    ...(ehMaster
      ? [{ id: "acoes" as const, label: "Log de ações" }]
      : []),
  ];
  const podeCriarAlbum = ehGestao(nivel);
  const podeExcluirBatalha = ehGestao(nivel);

  return (
    <main className={`${PAGE_SHELL} py-8`}>
      <Link href="/" className="text-sm text-cmm-muted hover:text-cmm-red">
        ← Catálogo
      </Link>
      <h1 className="mt-4 font-display text-4xl tracking-wide">Admin</h1>

      {checandoSessao && !autenticado ? (
        <p className="mt-6 text-sm text-cmm-muted">Carregando…</p>
      ) : precisaStepup && !autenticado ? (
        <form
          onSubmit={confirmarStepup}
          className="mt-6 max-w-sm space-y-3 rounded-lg border border-cmm-border bg-cmm-card p-4"
        >
          <p className="text-sm text-cmm-muted">
            Conta {stepupPapel}: confirme senha e o código do autenticador.
          </p>
          {stepupErro ? (
            <p className="text-sm text-cmm-red">{stepupErro}</p>
          ) : null}
          <label className="block text-xs text-cmm-muted">
            Senha da conta
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
              required
              autoComplete="current-password"
            />
          </label>
          <label className="block text-xs text-cmm-muted">
            Código do autenticador
            <input
              type="text"
              inputMode="numeric"
              value={codigoTotp}
              onChange={(e) => setCodigoTotp(e.target.value)}
              className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
              required
              autoComplete="one-time-code"
            />
          </label>
          <button
            type="submit"
            disabled={carregando}
            className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
          >
            {carregando ? "…" : "Confirmar"}
          </button>
        </form>
      ) : !autenticado ? (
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
            className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
          >
            {carregando ? "…" : "Entrar"}
          </button>
        </form>
      ) : (
        <div className="mt-6 space-y-6">
          {nivel !== "dono" && (
            <div className="rounded-lg border border-cmm-border bg-cmm-card p-3 text-sm text-cmm-muted">
              <p>
                Sessão + senha + autenticador. Você está como{" "}
                <span className="text-cmm-red">{nivel}</span>
                {nivel === "editor"
                  ? ": edita álbuns e edita/avança batalhas."
                  : ": álbuns, padrinhos e batalhas."}
              </p>
              {!mostrarSenhaDono ? (
                <button
                  type="button"
                  onClick={() => setMostrarSenhaDono(true)}
                  className="mt-2 text-xs text-cmm-red hover:underline"
                >
                  Acesso completo com senha do admin
                </button>
              ) : (
                <form
                  onSubmit={entrar}
                  className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <label className="block flex-1 text-xs text-cmm-muted">
                    Senha admin
                    <input
                      type="password"
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      className="mt-1 w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text"
                      required
                      autoComplete="current-password"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={carregando}
                    className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
                  >
                    {carregando ? "…" : "Desbloquear"}
                  </button>
                </form>
              )}
            </div>
          )}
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
                    ? "bg-cmm-red-solid text-white"
                    : "border border-cmm-border text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {SYNC_PLANILHA_HABILITADA && aba === "sync" && (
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
                  className="rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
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

              {(syncing || syncLog) && (
                <div className="mt-4">
                  <p className="mb-1 text-xs text-cmm-muted">
                    Log da sincronização
                  </p>
                  <pre className="max-h-[480px] overflow-auto rounded border border-cmm-border bg-cmm-bg p-3 text-xs leading-relaxed text-cmm-text">
                    {syncing && !syncLog
                      ? "Sincronizando… aguarde o resultado."
                      : syncLog}
                  </pre>
                </div>
              )}
            </section>
          )}

          {aba === "capas" && (
            <div className="space-y-8">
              <section className="rounded-lg border border-cmm-border bg-cmm-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-xl tracking-wide">
                      Álbuns
                    </h2>
                    <p className="mt-1 text-sm text-cmm-muted">
                      A lista carrega completa com paginação. Use a busca para
                      filtrar. Clique numa célula para editar o campo; no título
                      abre o formulário completo.
                    </p>
                  </div>
                  {podeCriarAlbum && (
                    <button
                      type="button"
                      onClick={() => setModalCadastrar(true)}
                      className="shrink-0 rounded bg-cmm-red-solid px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
                    >
                      Cadastrar álbum
                    </button>
                  )}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="search"
                    value={buscaCapa}
                    onChange={(e) => setBuscaCapa(e.target.value)}
                    placeholder="Filtrar por banda, álbum, slug ou episódio"
                    className="flex-1 rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm"
                    aria-label="Filtrar álbuns"
                  />
                  {buscandoCapa && (
                    <span className="text-xs text-cmm-muted">Filtrando…</span>
                  )}
                </div>

                <AlbumAdminLista
                  albuns={listaAlbuns}
                  senha={senha}
                  slugEditando={slugEditando}
                  onEditarTitulo={setSlugEditando}
                  onFecharEdicao={() => setSlugEditando(null)}
                  onSaved={albumSalvo}
                  onErro={(mensagem) => toast(mensagem, "erro")}
                  page={albunsPage}
                  pageSize={ALBUNS_PAGE_SIZE}
                  total={albunsTotal}
                  onPageChange={(page) => {
                    void carregarAlbuns(senha, {
                      busca: buscaCapa.trim(),
                      page,
                      ordem: albunsOrdem,
                      dir: albunsDir,
                    });
                  }}
                  ordem={albunsOrdem}
                  dir={albunsDir}
                  onOrdenar={(campo) => {
                    const proximaDir: DirecaoOrdem =
                      albunsOrdem === campo
                        ? albunsDir === "asc"
                          ? "desc"
                          : "asc"
                        : campo === "episodio" ||
                            campo === "nota_podcast" ||
                            campo === "ano" ||
                            campo === "deezer_album_id"
                          ? "desc"
                          : "asc";
                    setAlbunsOrdem(campo);
                    setAlbunsDir(proximaDir);
                    void carregarAlbuns(senha, {
                      busca: buscaCapa.trim(),
                      page: 1,
                      ordem: campo,
                      dir: proximaDir,
                    });
                  }}
                />
              </section>

              <section>
                <h2 className="font-display text-xl tracking-wide">
                  Sem capa ({semCapaTotal})
                </h2>
                {semCapaTotal === 0 ? (
                  <p className="mt-2 text-sm text-cmm-muted">
                    Todos os álbuns ativos têm capa.
                  </p>
                ) : (
                  <>
                    {semCapaTotal > semCapa.length && (
                      <p className="mt-2 text-xs text-cmm-muted">
                        Mostrando {semCapa.length} de {semCapaTotal}. O sync
                        continua preenchendo o restante.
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
                              className="rounded bg-cmm-red-solid px-3 py-2 text-sm text-white hover:bg-cmm-red-hover"
                            >
                              Salvar capa
                            </button>
                            <button
                              type="button"
                              onClick={() => void abrirAlbum(a.slug)}
                              className="rounded border border-cmm-border px-3 py-2 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                            >
                              Editar álbum
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            </div>
          )}

          {aba === "padrinhos" && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl tracking-wide">
                  Padrinhos ({padrinhos.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void carregarPadrinhos(senha)
                        .then(() => toast("Lista atualizada."))
                        .catch((e) =>
                          toast(
                            e instanceof Error
                              ? e.message
                              : "Erro ao atualizar.",
                            "erro"
                          )
                        );
                    }}
                    className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                  >
                    Atualizar lista
                  </button>
                  <button
                    type="button"
                    onClick={exportarCsv}
                    className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                  >
                    Exportar CSV
                  </button>
                </div>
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
                            {p.eh_caster && (
                              <span className="text-xs text-cmm-red">
                                caster
                              </span>
                            )}{" "}
                            {p.papel && (
                              <span className="text-xs text-cmm-red">
                                {p.papel}
                              </span>
                            )}{" "}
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
                          <label className="sr-only" htmlFor={`papel-${p.id}`}>
                            Papel de {p.nome}
                          </label>
                          <select
                            id={`papel-${p.id}`}
                            value={p.papel ?? ""}
                            disabled={!ehMaster && p.papel === "admin"}
                            title={
                              !ehMaster && p.papel === "admin"
                                ? "Só o master (/admin) altera outro administrador"
                                : undefined
                            }
                            onChange={(e) => {
                              const v = e.target.value;
                              void definirPapel(
                                p,
                                v === "admin" || v === "editor" ? v : null
                              );
                            }}
                            className="rounded border border-cmm-border bg-cmm-bg px-2 py-1 text-xs text-cmm-muted disabled:opacity-50"
                          >
                            <option value="">Sem papel</option>
                            <option value="editor">Editor</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              void patchPadrinho(p.id, {
                                eh_caster: !p.eh_caster,
                              })
                            }
                            className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                            title="Marca/desmarca flag de caster (microfone no avatar)"
                          >
                            {p.eh_caster ? "Tirar caster" : "Marcar caster"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void mesclarCasterOrfa(p)}
                            className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                            title="Liga notas de caster em texto puro com o mesmo nome a este padrinho"
                          >
                            Mesclar órfãs
                          </button>
                          <button
                            type="button"
                            disabled={!ehMaster && p.papel === "admin"}
                            title={
                              !ehMaster && p.papel === "admin"
                                ? "Só o master pode desativar outro administrador"
                                : undefined
                            }
                            onClick={() =>
                              void patchPadrinho(p.id, { ativo: !p.ativo })
                            }
                            className="rounded border border-cmm-border px-2 py-1 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text disabled:opacity-40"
                          >
                            {p.ativo ? "Desativar" : "Reativar"}
                          </button>
                          <button
                            type="button"
                            disabled={!ehMaster && p.papel === "admin"}
                            title={
                              !ehMaster && p.papel === "admin"
                                ? "Só o master pode remover outro administrador"
                                : undefined
                            }
                            onClick={() => void removerPadrinho(p)}
                            className="rounded border border-red-900 px-2 py-1 text-xs text-red-300 hover:border-red-600 disabled:opacity-40"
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
                          className="rounded bg-cmm-red-solid px-3 py-1.5 text-sm text-white hover:bg-cmm-red-hover"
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

          {aba === "acoes" && ehMaster && (
            <AdminAcoesLog
              senha={senha}
              headersAdmin={headersAdmin}
              comSenha={comSenha}
            />
          )}

          {aba === "batalhas" && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl tracking-wide">
                  Batalhas ({batalhas.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    void carregarBatalhas(senha)
                      .then(() => toast("Lista atualizada."))
                      .catch((e) =>
                        toast(
                          e instanceof Error
                            ? e.message
                            : "Erro ao atualizar.",
                          "erro"
                        )
                      );
                  }}
                  className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
                >
                  Atualizar lista
                </button>
              </div>
              {batalhas.length === 0 ? (
                <p className="mt-2 text-sm text-cmm-muted">
                  Nenhuma batalha criada ainda.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {batalhas.map((b) => (
                    <li
                      key={b.id}
                      className="rounded-lg border border-cmm-border bg-cmm-card p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium">{b.titulo}</p>
                          <p className="text-xs text-cmm-muted">
                            {b.status} · rodada {b.rodada_atual} · por{" "}
                            {b.criador_nome}
                          </p>
                          <Link
                            href={`/batalhas/${b.slug}`}
                            className="mt-1 inline-block text-xs text-cmm-red hover:underline"
                          >
                            Abrir página
                          </Link>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {b.status === "ativa" && (
                            <button
                              type="button"
                              onClick={() => void adiantarBatalha(b)}
                              className="rounded border border-cmm-red/50 px-2 py-1 text-xs text-cmm-red hover:bg-cmm-red/10"
                            >
                              {b.rodada_atual >= 3
                                ? "Encerrar final"
                                : "Adiantar rodada"}
                            </button>
                          )}
                          {podeExcluirBatalha && (
                            <button
                              type="button"
                              onClick={() => void removerBatalha(b)}
                              className="rounded border border-cmm-border px-2 py-1 text-xs text-red-400 hover:border-red-400"
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                        <input
                          value={editBatalhaTitulo[b.slug] ?? b.titulo}
                          onChange={(e) =>
                            setEditBatalhaTitulo((prev) => ({
                              ...prev,
                              [b.slug]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
                          aria-label={`Editar título de ${b.titulo}`}
                        />
                        <button
                          type="button"
                          onClick={() => void salvarBatalhaTitulo(b.slug)}
                          className="rounded bg-cmm-red-solid px-3 py-1.5 text-sm text-white hover:bg-cmm-red-hover"
                        >
                          Salvar título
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

      {montado &&
        modalCadastrar &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-4 sm:items-center">
            <button
              type="button"
              className="absolute inset-0 cursor-default"
              aria-label="Fechar cadastro de álbum"
              onClick={() => setModalCadastrar(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Cadastrar álbum"
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-x-hidden overflow-y-auto rounded-lg border border-cmm-border bg-cmm-card p-4 shadow-red-glow sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl tracking-wide">
                    Cadastrar álbum
                  </h2>
                  <p className="mt-1 text-sm text-cmm-muted">
                    Busque no Deezer para preencher os campos, corrija o que
                    precisar e informe a nota do podcast.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalCadastrar(false)}
                  className="shrink-0 text-sm text-cmm-muted hover:text-cmm-red"
                >
                  Fechar
                </button>
              </div>
              <AlbumAdminEditor
                criar
                senha={senha}
                onCreated={(album) => {
                  toast(
                    `Álbum cadastrado: ${album.banda} — ${album.album}.`
                  );
                  setSlugEditando(null);
                  setModalCadastrar(false);
                  setBuscaCapa("");
                  void carregarAlbuns(senha, {
                    page: 1,
                    ordem: albunsOrdem,
                    dir: albunsDir,
                  });
                  void carregarStatus(senha).catch(() => undefined);
                }}
                onCancel={() => setModalCadastrar(false)}
                onErro={(mensagem) => toast(mensagem, "erro")}
              />
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
