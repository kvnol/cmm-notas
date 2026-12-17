import Link from "next/link";
import type { PosicaoRankingItem } from "@/lib/ranking-posicao";
import { formatarLegendaPosicoes } from "@/lib/ranking-posicao";

type Props = {
  posicoes: PosicaoRankingItem[];
};

/** Legenda de posição no ranking (média padrinhos), abaixo da capa. */
export function AlbumRankingLegenda({ posicoes }: Props) {
  const texto = formatarLegendaPosicoes(posicoes);
  if (!texto) return null;

  return (
    <p className="mt-3 text-sm leading-snug text-cmm-muted">
      <Link
        href="/ranking"
        className="transition hover:text-cmm-red"
        title="Ver rankings"
      >
        {texto}
      </Link>
    </p>
  );
}
