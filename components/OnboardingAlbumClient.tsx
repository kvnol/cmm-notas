"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OnboardingProximoDisco } from "./OnboardingProximoDisco";
import { VoteControl } from "./VoteControl";

type Props = {
  slug: string;
  autenticado: boolean;
  notaInicial: number | null;
};

/**
 * Modo ?onboarding=1: voto em destaque + “próximo disco” após salvar.
 */
export function OnboardingAlbumClient({
  slug,
  autenticado,
  notaInicial,
}: Props) {
  const [nota, setNota] = useState<number | null>(notaInicial);
  const [nAntes, setNAntes] = useState<number | null>(null);
  const [votoNovoNestaSessao, setVotoNovoNestaSessao] = useState(
    notaInicial == null
  );

  useEffect(() => {
    let ativo = true;
    void fetch("/api/onboarding/sugestoes?qtd=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { n_notas?: number }) => {
        if (!ativo) return;
        const n = typeof j.n_notas === "number" ? j.n_notas : 0;
        // Se já tinha nota nesta página, a contagem da API já inclui este álbum.
        setNAntes(notaInicial != null ? Math.max(0, n - 1) : n);
      })
      .catch(() => {
        if (ativo) setNAntes(notaInicial != null ? 1 : 0);
      });
    return () => {
      ativo = false;
    };
  }, [notaInicial]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-cmm-muted">
        Fluxo de ativação ·{" "}
        <Link href="/" className="text-cmm-red hover:underline">
          outro disco / catálogo
        </Link>
      </p>
      <VoteControl
        slug={slug}
        autenticado={autenticado}
        notaInicial={notaInicial}
        onVoteSaved={({ acao, nota: n }) => {
          if (acao === "remover") {
            setNota(null);
            setVotoNovoNestaSessao(true);
            return;
          }
          if (acao === "salvar") setVotoNovoNestaSessao(true);
          setNota(n);
        }}
      />
      <OnboardingProximoDisco
        slugAtual={slug}
        temNota={nota != null}
        nNotasAntesDoVoto={nAntes}
        votoFoiNovo={votoNovoNestaSessao && notaInicial == null}
      />
    </div>
  );
}
