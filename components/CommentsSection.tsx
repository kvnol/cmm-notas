"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { trackComment } from "@/lib/analytics";
import { markdownLiteParaHtml } from "@/lib/markdown-lite";
import type { ComentarioDTO } from "@/lib/comentarios";
import { mutacaoPadrinho, pedirBackgroundSync } from "@/lib/offline-fila";
import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { useAuthModal } from "./AuthProvider";
import { ComentariosSkeleton } from "./Skeleton";
import { useToast } from "./Toast";

type Ordem = "recentes" | "antigos" | "relevantes";

type Props = {
  slug?: string;
  apiPath?: string;
  autenticado: boolean;
  titulo?: string;
  vazio?: string;
  analyticsSlug?: string;
};

function Toolbar({
  onBold,
  onItalic,
  onLink,
}: {
  onBold: () => void;
  onItalic: () => void;
  onLink: () => void;
}) {
  return (
    <div className="flex gap-1" role="toolbar" aria-label="Formatação">
      <button
        type="button"
        onClick={onBold}
        className="rounded border border-cmm-border px-2 py-0.5 text-xs font-bold text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
        aria-label="Negrito"
        title="Negrito **texto**"
      >
        B
      </button>
      <button
        type="button"
        onClick={onItalic}
        className="rounded border border-cmm-border px-2 py-0.5 text-xs italic text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
        aria-label="Itálico"
        title="Itálico *texto*"
      >
        I
      </button>
      <button
        type="button"
        onClick={onLink}
        className="rounded border border-cmm-border px-2 py-0.5 text-xs text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
        aria-label="Link"
        title="Link [texto](url)"
      >
        Link
      </button>
    </div>
  );
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  before: string,
  after: string
) {
  const selected = value.slice(start, end) || "texto";
  const next =
    value.slice(0, start) + before + selected + after + value.slice(end);
  return {
    next,
    selStart: start + before.length,
    selEnd: start + before.length + selected.length,
  };
}

function CommentForm({
  initial = "",
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  submitLabel: string;
  onSubmit: (texto: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [texto, setTexto] = useState(initial);
  const [enviando, setEnviando] = useState(false);
  const areaId = useId();

  function applyFormat(kind: "bold" | "italic" | "link") {
    const el = document.getElementById(areaId) as HTMLTextAreaElement | null;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    let result;
    if (kind === "bold") result = wrapSelection(texto, start, end, "**", "**");
    else if (kind === "italic")
      result = wrapSelection(texto, start, end, "*", "*");
    else {
      const selected = texto.slice(start, end) || "texto";
      result = wrapSelection(texto, start, end, "[", "](https://)");
      // adjust selection to url part roughly
      result.selStart = start + selected.length + 3;
      result.selEnd = result.selStart + "https://".length;
    }
    setTexto(result.next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result!.selStart, result!.selEnd);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    try {
      await onSubmit(texto.trim());
      setTexto("");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
      <Toolbar
        onBold={() => applyFormat("bold")}
        onItalic={() => applyFormat("italic")}
        onLink={() => applyFormat("link")}
      />
      <textarea
        id={areaId}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={3}
        maxLength={4000}
        placeholder="Escreva um comentário… **negrito**, *itálico*, [link](https://…)"
        className="w-full rounded border border-cmm-border bg-cmm-bg px-3 py-2 text-sm text-cmm-text placeholder:text-cmm-muted/60"
        required
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={enviando || !texto.trim()}
          className="rounded bg-cmm-red px-3 py-1.5 text-sm text-white hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {enviando ? "Enviando…" : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-cmm-border px-3 py-1.5 text-sm text-cmm-muted hover:border-cmm-red hover:text-cmm-text"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function VoteArrows({
  likes,
  dislikes,
  meuVoto,
  onVote,
}: {
  likes: number;
  dislikes: number;
  meuVoto: 1 | -1 | null;
  onVote: (v: 1 | -1 | 0) => void;
}) {
  const saldo = likes - dislikes;
  return (
    <div className="flex flex-col items-center gap-0.5 text-cmm-muted">
      <button
        type="button"
        aria-label="Curtir"
        aria-pressed={meuVoto === 1}
        onClick={() => onVote(meuVoto === 1 ? 0 : 1)}
        className={`leading-none transition hover:text-cmm-red ${
          meuVoto === 1 ? "text-cmm-red" : ""
        }`}
      >
        ▲
      </button>
      <span
        className={`min-w-[1.5rem] text-center font-display text-sm ${
          saldo > 0 ? "text-cmm-red" : saldo < 0 ? "text-red-400/80" : ""
        }`}
        title={`${likes} ▲ · ${dislikes} ▼`}
      >
        {saldo}
      </span>
      <button
        type="button"
        aria-label="Não curtir"
        aria-pressed={meuVoto === -1}
        onClick={() => onVote(meuVoto === -1 ? 0 : -1)}
        className={`leading-none transition hover:text-cmm-red ${
          meuVoto === -1 ? "text-cmm-red" : ""
        }`}
      >
        ▼
      </button>
    </div>
  );
}

function CommentItem({
  c,
  apiPath,
  analyticsSlug,
  autenticado,
  profundidade,
  onChanged,
}: {
  c: ComentarioDTO;
  apiPath: string;
  analyticsSlug: string;
  autenticado: boolean;
  profundidade: number;
  onChanged: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [respondendo, setRespondendo] = useState(false);
  const [local, setLocal] = useState(c);
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  useEffect(() => {
    setLocal(c);
  }, [c]);

  async function reagir(valor: 1 | -1 | 0) {
    if (!autenticado) {
      openAuth({ onSuccess: onChanged });
      return;
    }
    if (String(local.id).startsWith("offline-")) {
      toast("Espere publicar o comentário para reagir.", "erro");
      return;
    }
    const anterior = {
      likes: local.likes,
      dislikes: local.dislikes,
      meu_voto: local.meu_voto,
    };
    setLocal((prev) => {
      let likes = prev.likes;
      let dislikes = prev.dislikes;
      if (prev.meu_voto === 1) likes -= 1;
      if (prev.meu_voto === -1) dislikes -= 1;
      if (valor === 1) likes += 1;
      if (valor === -1) dislikes += 1;
      return {
        ...prev,
        likes,
        dislikes,
        meu_voto: valor === 0 ? null : valor,
        score: likes - dislikes + prev.respostas_count * 2,
      };
    });
    const r = await mutacaoPadrinho(`/api/comentarios/${local.id}/reacao`, {
      method: "PUT",
      body: JSON.stringify({ valor }),
      label: "Reagir a comentário",
    });
    if (!r.ok) {
      setLocal((prev) => ({
        ...prev,
        ...anterior,
        score: anterior.likes - anterior.dislikes + prev.respostas_count * 2,
      }));
      toast(r.erro ?? "Erro ao reagir.", "erro");
      return;
    }
    trackComment({ slug: analyticsSlug, acao: "reagir", offline: r.offline });
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Reação guardada. Publica quando ficar online.");
      return;
    }
    setLocal((prev) => ({
      ...prev,
      likes: Number(r.data.likes ?? prev.likes),
      dislikes: Number(r.data.dislikes ?? prev.dislikes),
      meu_voto:
        r.data.meu_voto === 1 || r.data.meu_voto === -1
          ? r.data.meu_voto
          : null,
      score:
        Number(r.data.likes ?? prev.likes) -
        Number(r.data.dislikes ?? prev.dislikes) +
        prev.respostas_count * 2,
    }));
  }

  async function salvarEdicao(texto: string) {
    if (String(local.id).startsWith("offline-")) {
      toast("Espere publicar o comentário para editar.", "erro");
      return;
    }
    const r = await mutacaoPadrinho(`/api/comentarios/${local.id}`, {
      method: "PATCH",
      body: JSON.stringify({ texto }),
      label: "Editar comentário",
    });
    if (!r.ok) {
      toast(r.erro ?? "Erro ao editar.", "erro");
      return;
    }
    trackComment({ slug: analyticsSlug, acao: "editar", offline: r.offline });
    setLocal((prev) => ({
      ...prev,
      texto,
      editado: true,
      atualizado_em: new Date().toISOString(),
    }));
    setEditando(false);
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Edição guardada. Publica quando ficar online.");
      return;
    }
    const comentario = r.data.comentario as
      | { texto?: string; atualizado_em?: string }
      | undefined;
    if (comentario?.texto) {
      setLocal((prev) => ({
        ...prev,
        texto: comentario.texto!,
        editado: true,
        atualizado_em: comentario.atualizado_em ?? prev.atualizado_em,
      }));
    }
    toast("Comentário atualizado.");
  }

  async function remover() {
    if (!confirm("Remover este comentário?")) return;
    if (String(local.id).startsWith("offline-")) {
      onChanged();
      toast("Comentário local removido.");
      return;
    }
    const r = await mutacaoPadrinho(`/api/comentarios/${local.id}`, {
      method: "DELETE",
      body: "{}",
      label: "Remover comentário",
    });
    if (!r.ok) {
      toast(r.erro ?? "Erro ao remover.", "erro");
      return;
    }
    trackComment({ slug: analyticsSlug, acao: "remover", offline: r.offline });
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Remoção guardada. Publica quando ficar online.");
    } else {
      toast("Comentário removido.");
    }
    onChanged();
  }

  async function responder(texto: string) {
    if (!autenticado) {
      openAuth({ onSuccess: onChanged });
      return;
    }
    if (String(local.id).startsWith("offline-")) {
      toast("Espere publicar o comentário para responder.", "erro");
      return;
    }
    const r = await mutacaoPadrinho(apiPath, {
      method: "POST",
      body: JSON.stringify({ texto, parent_id: local.id }),
      label: "Responder comentário",
    });
    if (!r.ok) {
      toast(r.erro ?? "Erro ao responder.", "erro");
      return;
    }
    trackComment({ slug: analyticsSlug, acao: "responder", offline: r.offline });
    setRespondendo(false);
    if (r.offline) {
      void pedirBackgroundSync();
      toast("Resposta guardada. Publica quando ficar online.");
    } else {
      toast("Resposta publicada.");
    }
    onChanged();
  }

  async function alternarFixar() {
    if (!local.pode_fixar) return;
    if (String(local.id).startsWith("offline-")) {
      toast("Espere publicar o comentário para fixar.", "erro");
      return;
    }
    const proximo = !local.fixado;
    const r = await mutacaoPadrinho(`/api/comentarios/${local.id}/fixar`, {
      method: "PUT",
      body: JSON.stringify({ fixado: proximo }),
      label: proximo ? "Fixar comentário" : "Desafixar comentário",
    });
    if (!r.ok) {
      toast(r.erro ?? "Erro ao fixar.", "erro");
      return;
    }
    trackComment({ slug: analyticsSlug, acao: "fixar", offline: r.offline });
    if (r.offline) {
      setLocal((prev) => ({ ...prev, fixado: proximo }));
      void pedirBackgroundSync();
      toast(
        proximo
          ? "Fixar guardado. Publica quando ficar online."
          : "Desafixar guardado. Publica quando ficar online."
      );
      return;
    }
    toast(proximo ? "Comentário fixado." : "Comentário desafixado.");
    onChanged();
  }

  return (
    <li
      id={`comentario-${local.id}`}
      className={`${profundidade > 0 ? "ml-6 border-l border-cmm-border pl-4 sm:ml-10" : ""} scroll-mt-20`}
    >
      <div
        className={`flex gap-3 py-3 ${
          local.fixado && profundidade === 0
            ? "rounded-md bg-cmm-card/60 px-2 -mx-2 sm:px-3 sm:-mx-3"
            : ""
        }`}
      >
        <VoteArrows
          likes={local.likes}
          dislikes={local.dislikes}
          meuVoto={local.meu_voto}
          onVote={(v) => void reagir(v)}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-cmm-muted">
            {local.fixado && profundidade === 0 && (
              <span className="font-medium text-cmm-red">Fixado</span>
            )}
            <Link
              href={perfilHref(local.padrinho_id)}
              className="font-medium text-cmm-text transition hover:text-cmm-red"
            >
              {local.padrinho_nome}
            </Link>
            {local.nota != null && (
              <span
                className="rounded bg-cmm-red/15 px-1.5 py-0.5 font-display text-[11px] leading-none text-cmm-red"
                title={`Nota neste álbum: ${local.nota.toFixed(1)}`}
              >
                {local.nota.toFixed(1)}
              </span>
            )}
            <time dateTime={local.criado_em}>
              {new Date(local.criado_em).toLocaleString("pt-BR")}
            </time>
            {local.editado && <span>(editado)</span>}
            {String(local.id).startsWith("offline-") && (
              <span className="text-amber-200/90">aguardando rede</span>
            )}
          </div>

          {editando ? (
            <div className="mt-2">
              <CommentForm
                initial={local.texto}
                submitLabel="Salvar"
                onSubmit={salvarEdicao}
                onCancel={() => setEditando(false)}
              />
            </div>
          ) : (
            <div
              className="prose-comment mt-1 overflow-x-hidden break-words text-sm leading-relaxed text-cmm-text [&_a]:break-all [&_a]:text-cmm-red [&_a]:underline"
              dangerouslySetInnerHTML={{
                __html: markdownLiteParaHtml(local.texto),
              }}
            />
          )}

          {!editando && (
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (!autenticado) openAuth({ onSuccess: onChanged });
                  else setRespondendo((v) => !v);
                }}
                className="text-cmm-muted hover:text-cmm-red"
              >
                Responder
              </button>
              {local.pode_editar && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditando(true)}
                    className="text-cmm-muted hover:text-cmm-red"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void remover()}
                    className="text-cmm-muted hover:text-red-300"
                  >
                    Remover
                  </button>
                </>
              )}
              {local.pode_fixar && profundidade === 0 && (
                <button
                  type="button"
                  onClick={() => void alternarFixar()}
                  className="text-cmm-muted hover:text-cmm-red"
                >
                  {local.fixado ? "Desafixar" : "Fixar"}
                </button>
              )}
            </div>
          )}

          {respondendo && (
            <div className="mt-3">
              <CommentForm
                submitLabel="Responder"
                onSubmit={responder}
                onCancel={() => setRespondendo(false)}
              />
            </div>
          )}
        </div>
      </div>

      {local.respostas.length > 0 && (
        <ul>
          {local.respostas.map((r) => (
            <CommentItem
              key={r.id}
              c={r}
              apiPath={apiPath}
              analyticsSlug={analyticsSlug}
              autenticado={autenticado}
              profundidade={profundidade + 1}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function CommentsSection({
  slug,
  apiPath,
  autenticado,
  titulo = "Comentários",
  vazio = "Ainda não há comentários neste álbum.",
  analyticsSlug,
}: Props) {
  const path =
    apiPath ??
    (slug ? `/api/albuns/${encodeURIComponent(slug)}/comentarios` : "");
  const analytics = analyticsSlug ?? slug ?? "mural";
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [comentarios, setComentarios] = useState<ComentarioDTO[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await fetch(`${path}?ordem=${ordem}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.erro ?? "Erro ao carregar.");
      setComentarios(data.comentarios ?? []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar comentários.");
    } finally {
      setCarregando(false);
    }
  }, [path, ordem]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (carregando) return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash.startsWith("comentario-")) return;
    const el = document.getElementById(hash);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [carregando, comentarios]);

  useEffect(() => {
    function onSynced() {
      void carregar();
    }
    window.addEventListener("cmm-offline-synced", onSynced);
    return () => window.removeEventListener("cmm-offline-synced", onSynced);
  }, [carregar]);

  async function publicar(texto: string) {
    if (!autenticado) {
      openAuth({ onSuccess: () => void carregar() });
      return;
    }
    const r = await mutacaoPadrinho(path, {
      method: "POST",
      body: JSON.stringify({ texto }),
      label: "Publicar comentário",
    });
    if (!r.ok) {
      toast(r.erro ?? "Erro ao publicar.", "erro");
      return;
    }
    trackComment({ slug: analytics, acao: "criar", offline: r.offline });
    if (r.offline) {
      const agora = new Date().toISOString();
      const local: ComentarioDTO = {
        id: `offline-${Date.now()}`,
        parent_id: null,
        texto,
        padrinho_id: "eu",
        padrinho_nome: "Você (pendente)",
        nota: null,
        criado_em: agora,
        atualizado_em: agora,
        editado: false,
        fixado: false,
        likes: 0,
        dislikes: 0,
        respostas_count: 0,
        score: 0,
        meu_voto: null,
        pode_editar: true,
        pode_fixar: false,
        respostas: [],
      };
      setComentarios((prev) => [local, ...prev]);
      void pedirBackgroundSync();
      toast("Comentário guardado. Publica quando ficar online.");
      return;
    }
    toast("Comentário publicado.");
    await carregar();
  }

  const total =
    comentarios.length +
    comentarios.reduce((acc, c) => acc + c.respostas.length, 0);

  return (
    <section className="mt-10 border-t border-cmm-border pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl tracking-wide">
          {titulo}{" "}
          <span className="text-base text-cmm-muted">({total})</span>
        </h2>
        <label className="flex flex-col gap-1 text-xs text-cmm-muted">
          Ordenar
          <select
            value={ordem}
            onChange={(e) => setOrdem(e.target.value as Ordem)}
            className="rounded border border-cmm-border bg-cmm-card px-3 py-1.5 text-sm text-cmm-text"
            aria-label="Ordenação dos comentários"
          >
            <option value="recentes">Mais recentes</option>
            <option value="antigos">Mais antigos</option>
            <option value="relevantes">Mais relevantes</option>
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-lg border border-cmm-border bg-cmm-card p-4">
        {autenticado ? (
          <CommentForm submitLabel="Comentar" onSubmit={publicar} />
        ) : (
          <div>
            <p className="text-sm text-cmm-muted">
              Entre como padrinho para escrever.
            </p>
            <button
              type="button"
              onClick={() => openAuth({ onSuccess: () => void carregar() })}
              className="mt-3 rounded bg-cmm-red px-4 py-2 text-sm text-white hover:bg-cmm-red-hover"
            >
              Entrar para escrever
            </button>
          </div>
        )}
      </div>

      {erro && (
        <p className="mt-4 text-sm text-red-300" role="alert">
          {erro}
        </p>
      )}

      {carregando ? (
        <ComentariosSkeleton />
      ) : comentarios.length === 0 && !erro ? (
        <p className="mt-6 text-sm text-cmm-muted">
          {vazio}
        </p>
      ) : comentarios.length > 0 ? (
        <ul className="mt-6 divide-y divide-cmm-border">
          {comentarios.map((c) => (
            <CommentItem
              key={c.id}
              c={c}
              apiPath={path}
              analyticsSlug={analytics}
              autenticado={autenticado}
              profundidade={0}
              onChanged={() => void carregar()}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
