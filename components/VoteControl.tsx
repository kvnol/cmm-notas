"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { trackRecoAvaliada14d, trackVote } from "@/lib/analytics";
import {
  lerAtribuicaoReco,
  payloadAtribuicaoReco,
  removerAtribuicaoReco,
} from "@/lib/reco-attribution";
import { mutacaoPadrinho, pedirBackgroundSync } from "@/lib/offline-fila";
import { useAuthModal } from "./AuthProvider";
import { useToast } from "./Toast";

type Props = {
  slug: string;
  autenticado: boolean;
  notaInicial: number | null;
  onVoteSaved?: (info: {
    acao: "salvar" | "atualizar" | "remover";
    nota: number | null;
  }) => void;
};

export function VoteControl({
  slug,
  autenticado,
  notaInicial,
  onVoteSaved,
}: Props) {
  const [nota, setNota] = useState(notaInicial ?? 7);
  const [salvando, setSalvando] = useState(false);
  const [atual, setAtual] = useState(notaInicial);
  const [pendente, setPendente] = useState(false);
  const router = useRouter();
  const { toast } = useToast();
  const { openAuth } = useAuthModal();

  async function salvar() {
    if (!autenticado) {
      openAuth({
        pendingVote: { slug, nota },
        onSuccess: () => router.refresh(),
      });
      return;
    }

    setSalvando(true);
    const anterior = atual;
    setAtual(nota);
    // Só envia atribuição na 1ª nota; edição não reenvia (servidor também ignora).
    const atrPayload =
      anterior == null ? payloadAtribuicaoReco(slug) : null;
    const r = await mutacaoPadrinho(`/api/albuns/${slug}/voto`, {
      method: "PUT",
      body: JSON.stringify({ nota, ...atrPayload }),
      label: "Salvar voto",
    });
    setSalvando(false);

    if (!r.ok) {
      setAtual(anterior);
      toast(r.erro ?? "Erro ao salvar voto.", "erro");
      return;
    }
    const acao = anterior == null ? "salvar" : "atualizar";
    trackVote({ slug, nota, acao, offline: r.offline });
    const atrGa = lerAtribuicaoReco(slug);
    if (atrGa && (acao === "salvar" || acao === "atualizar")) {
      const viaClique = Boolean(atrGa.via_clique);
      trackRecoAvaliada14d({
        slug,
        posicao: atrGa.posicao,
        origem: atrGa.origem,
        tem_nota_podcast: atrGa.tem_nota_podcast,
        nota,
        dias_desde_exibicao: atrGa.dias_desde_exibicao,
        via_clique_reco: viaClique,
        via_voto: viaClique ? "reco" : "catalogo",
      });
    }
    // Limpa sempre após sucesso para não reutilizar a marca.
    removerAtribuicaoReco(slug);
    if (r.offline) {
      setPendente(true);
      void pedirBackgroundSync();
      toast("Nota guardada. Publica quando ficar online.");
      return;
    }
    setPendente(false);
    toast(anterior == null ? "Voto salvo!" : "Voto atualizado!");
    onVoteSaved?.({ acao, nota });
    router.refresh();
  }

  async function remover() {
    if (!confirm("Remover seu voto neste álbum?")) return;
    setSalvando(true);
    const anterior = atual;
    setAtual(null);
    const r = await mutacaoPadrinho(`/api/albuns/${slug}/voto`, {
      method: "DELETE",
      body: "{}",
      label: "Remover voto",
    });
    setSalvando(false);

    if (!r.ok) {
      setAtual(anterior);
      toast(r.erro ?? "Erro ao remover voto.", "erro");
      return;
    }
    trackVote({ slug, acao: "remover", offline: r.offline });
    if (r.offline) {
      setPendente(true);
      void pedirBackgroundSync();
      toast("Remoção guardada. Publica quando ficar online.");
      return;
    }
    setPendente(false);
    toast("Voto removido.");
    onVoteSaved?.({ acao: "remover", nota: null });
    router.refresh();
  }

  return (
    <div className="rounded-lg border border-cmm-border bg-cmm-card p-4">
      <label
        htmlFor="nota-slider"
        className="font-display text-lg tracking-wide text-cmm-text"
      >
        Sua nota: <span className="text-cmm-red">{nota.toFixed(1)}</span>
      </label>
      <input
        id="nota-slider"
        type="range"
        min={0}
        max={10}
        step={0.1}
        value={nota}
        onChange={(e) => setNota(Number(e.target.value))}
        className="mt-3 w-full accent-cmm-red"
        aria-label="Nota de 0 a 10"
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={nota}
      />
      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={10}
          step={0.1}
          value={nota}
          onChange={(e) => {
            const v = Math.round(Number(e.target.value) * 10) / 10;
            if (!Number.isNaN(v)) setNota(Math.min(10, Math.max(0, v)));
          }}
          className="w-20 rounded border border-cmm-border bg-cmm-bg px-2 py-1.5 text-sm"
          aria-label="Nota numérica"
        />
        <span className="text-xs text-cmm-muted">0 – 10 · passo 0,1</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={salvando}
          onClick={() => void salvar()}
          className="rounded bg-cmm-red px-4 py-2 text-sm font-medium text-white transition hover:bg-cmm-red-hover disabled:opacity-50"
        >
          {!autenticado
            ? "Dar minha nota"
            : atual == null
              ? "Salvar voto"
              : "Atualizar voto"}
        </button>
        {autenticado && atual != null && (
          <button
            type="button"
            disabled={salvando}
            onClick={() => void remover()}
            className="rounded border border-cmm-border px-4 py-2 text-sm text-cmm-muted transition hover:border-cmm-red hover:text-cmm-text disabled:opacity-50"
          >
            Remover voto
          </button>
        )}
      </div>
      {pendente && (
        <p className="mt-3 text-xs text-amber-200/90">
          Alteração em standby — publica automaticamente quando houver rede.
        </p>
      )}
      {!autenticado && (
        <p className="mt-3 text-xs text-cmm-muted">
          Você precisa entrar como padrinho. Se for o primeiro acesso, o
          cadastro é feito na hora.
        </p>
      )}
    </div>
  );
}
