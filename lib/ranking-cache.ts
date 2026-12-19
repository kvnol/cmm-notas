import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { montarPayloadRanking, type RankingApiPayload } from "@/lib/ranking-dados";

export const RANKING_TAG = "ranking";

const payloadCacheado = unstable_cache(
  async (): Promise<RankingApiPayload> => montarPayloadRanking(),
  ["ranking-payload"],
  { tags: [RANKING_TAG], revalidate: 3600 }
);

export async function carregarRankingCacheado(): Promise<RankingApiPayload> {
  return payloadCacheado();
}

/** Descarta o ranking em cache depois de nota, álbum, caster ou sync. */
export function invalidarRanking(): void {
  revalidateTag(RANKING_TAG);
  revalidatePath("/ranking");
}
