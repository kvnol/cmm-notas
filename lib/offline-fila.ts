/**
 * Fila de mutações de padrinho: guarda offline e publica ao voltar a rede.
 * Só use no client (IndexedDB).
 */

import { trackOfflineQueued } from "@/lib/analytics";
import { limparRankingCache, urlAlteraRanking } from "@/lib/ranking-cliente";

const DB_NAME = "cmm-offline";
const DB_VERSION = 2;
const STORE = "fila";
export const EVENTO_FILA = "cmm-fila";

export type ItemFila = {
  id: string;
  /** Itens com a mesma chave substituem o anterior (ex.: atualizar voto). */
  dedupeKey: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  label: string;
  criadoEm: number;
  /** Dono da mutação — não publicar com sessão de outra conta. */
  padrinhoId: string | null;
};

export type ResultadoMutacao = {
  ok: boolean;
  offline: boolean;
  status: number;
  data: Record<string, unknown>;
  erro?: string;
};

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `off-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function abrirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB indisponível"));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("dedupeKey", "dedupeKey", { unique: false });
        store.createIndex("criadoEm", "criadoEm", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Falha na transação"));
    tx.onabort = () => reject(tx.error ?? new Error("Transação abortada"));
  });
}

export function dedupeKeyDe(url: string, method: string, body?: string | null): string {
  const path = url.split("?")[0] ?? url;
  const m = method.toUpperCase();

  // Voto de álbum: última ação vence (salvar ou remover)
  if (/\/api\/albuns\/[^/]+\/voto$/.test(path)) return `voto:${path}`;

  // Nota de top: última ação por alvo+tipo
  if (/\/api\/padrinhos\/[^/]+\/top-nota$/.test(path)) {
    let tipo = "";
    try {
      if (body) tipo = String((JSON.parse(body) as { tipo?: string }).tipo ?? "");
    } catch {
      /* ignore */
    }
    const qs = url.includes("tipo=")
      ? new URL(url, "http://local").searchParams.get("tipo")
      : "";
    return `top:${path}:${tipo || qs || ""}`;
  }

  // Voto de batalha: um por confronto
  if (/\/api\/batalhas\/[^/]+\/confrontos\/[^/]+\/voto$/.test(path)) {
    return `batalha-voto:${path}`;
  }

  // Reação: última reação por comentário
  if (/\/api\/comentarios\/[^/]+\/reacao$/.test(path)) {
    return `reacao:${path}`;
  }

  // Editar/remover comentário existente: última ação por id
  if (/\/api\/comentarios\/[^/]+$/.test(path) && (m === "PATCH" || m === "DELETE")) {
    return `comentario:${path}`;
  }

  // Comentário novo / resposta: cada envio é único
  return `${m}:${path}:${uuid()}`;
}

export async function listarFila(): Promise<ItemFila[]> {
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).index("criadoEm").getAll();
    req.onsuccess = () => resolve((req.result as ItemFila[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function contarFila(): Promise<number> {
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function removerPorDedupe(dedupeKey: string): Promise<void> {
  const db = await abrirDb();
  const tx = db.transaction(STORE, "readwrite");
  const index = tx.objectStore(STORE).index("dedupeKey");
  const existentes = await new Promise<ItemFila[]>((resolve, reject) => {
    const req = index.getAll(dedupeKey);
    req.onsuccess = () => resolve((req.result as ItemFila[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  for (const item of existentes) {
    tx.objectStore(STORE).delete(item.id);
  }
  await txDone(tx);
}

export async function enfileirar(opts: {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string | null;
  label: string;
  dedupeKey?: string;
  padrinhoId?: string | null;
}): Promise<ItemFila> {
  const method = opts.method.toUpperCase();
  const body = opts.body ?? null;
  const dedupeKey =
    opts.dedupeKey ?? dedupeKeyDe(opts.url, method, body);

  // Substitui ação equivalente pendente (votos/reações); comentários têm chave única
  await removerPorDedupe(dedupeKey).catch(() => undefined);

  const item: ItemFila = {
    id: uuid(),
    dedupeKey,
    url: opts.url,
    method,
    headers: opts.headers ?? {},
    body,
    label: opts.label,
    criadoEm: Date.now(),
    padrinhoId: opts.padrinhoId ?? null,
  };

  const db = await abrirDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(item);
  await txDone(tx);
  trackOfflineQueued(item.label);
  avisarFila();
  return item;
}

export async function removerDaFila(id: string): Promise<void> {
  const db = await abrirDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
  avisarFila();
}

function avisarFila() {
  if (typeof window === "undefined") return;
  void contarFila()
    .then((n) => {
      window.dispatchEvent(
        new CustomEvent(EVENTO_FILA, { detail: { pendentes: n } })
      );
    })
    .catch(() => undefined);
}

async function idSessaoAtual(): Promise<string | null> {
  try {
    const me = await fetch("/api/me", { cache: "no-store" });
    const json = (await me.json().catch(() => ({}))) as {
      autenticado?: boolean;
      padrinho?: { id?: string };
    };
    return json.autenticado && json.padrinho?.id ? json.padrinho.id : null;
  } catch {
    return null;
  }
}

function redeIndisponivel(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof DOMException && err.name === "NetworkError") return true;
  return false;
}

/**
 * Executa mutação na rede; se estiver offline, entra na fila e retorna ok+offline.
 */
export async function mutacaoPadrinho(
  url: string,
  init: RequestInit & {
    label: string;
    dedupeKey?: string;
    padrinhoId?: string | null;
  }
): Promise<ResultadoMutacao> {
  const method = (init.method ?? "POST").toUpperCase();
  const body =
    typeof init.body === "string"
      ? init.body
      : init.body != null
        ? String(init.body)
        : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (init.headers) {
    const h = new Headers(init.headers);
    h.forEach((v, k) => {
      headers[k] = v;
    });
  }

  const dono = init.padrinhoId ?? (await idSessaoAtual());

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    await enfileirar({
      url,
      method,
      headers,
      body,
      label: init.label,
      dedupeKey: init.dedupeKey,
      padrinhoId: dono,
    });
    if (urlAlteraRanking(url)) await limparRankingCache();
    return {
      ok: true,
      offline: true,
      status: 202,
      data: { pendente: true, offline: true },
    };
  }

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body ?? undefined,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    if (!res.ok) {
      return {
        ok: false,
        offline: false,
        status: res.status,
        data,
        erro: typeof data.erro === "string" ? data.erro : "Erro ao salvar.",
      };
    }
    if (urlAlteraRanking(url)) await limparRankingCache();
    return { ok: true, offline: false, status: res.status, data };
  } catch (err) {
    if (!redeIndisponivel(err)) {
      return {
        ok: false,
        offline: false,
        status: 0,
        data: {},
        erro: "Falha ao salvar.",
      };
    }
    await enfileirar({
      url,
      method,
      headers,
      body,
      label: init.label,
      dedupeKey: init.dedupeKey,
      padrinhoId: dono,
    });
    if (urlAlteraRanking(url)) await limparRankingCache();
    return {
      ok: true,
      offline: true,
      status: 202,
      data: { pendente: true, offline: true },
    };
  }
}

export type SyncResultado = {
  publicados: number;
  falhas: number;
  aindaOffline: boolean;
};

let syncEmAndamento: Promise<SyncResultado> | null = null;

export async function sincronizarFila(): Promise<SyncResultado> {
  if (syncEmAndamento) return syncEmAndamento;
  syncEmAndamento = (async () => {
    const resultado: SyncResultado = {
      publicados: 0,
      falhas: 0,
      aindaOffline: false,
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      resultado.aindaOffline = true;
      return resultado;
    }

    const sessaoId = await idSessaoAtual();

    const itens = await listarFila();
    for (const item of itens) {
      if (!sessaoId) {
        continue;
      }
      // Fila antiga sem dono: só publica se a sessão atual for a mesma conta
      // que ainda está logada neste aparelho; senão, descarta.
      if (!item.padrinhoId) {
        await removerDaFila(item.id);
        continue;
      }
      if (item.padrinhoId !== sessaoId) {
        continue;
      }
      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers: item.headers,
          body: item.body ?? undefined,
          cache: "no-store",
        });
        if (res.ok) {
          await removerDaFila(item.id);
          resultado.publicados += 1;
          if (urlAlteraRanking(item.url)) await limparRankingCache();
          continue;
        }
        // 4xx (exceto 429): descarta — não adianta insistir
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          await removerDaFila(item.id);
          resultado.falhas += 1;
          continue;
        }
        // 5xx / 429: para e tenta depois
        resultado.aindaOffline = true;
        break;
      } catch {
        resultado.aindaOffline = true;
        break;
      }
    }

    avisarFila();
    return resultado;
  })();

  try {
    return await syncEmAndamento;
  } finally {
    syncEmAndamento = null;
  }
}

export async function pedirBackgroundSync(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.ready;
    const syncManager = (
      reg as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      }
    )?.sync;
    if (syncManager) {
      await syncManager.register("cmm-fila");
    }
  } catch {
    /* Background Sync opcional */
  }
}
