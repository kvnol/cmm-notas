/** Chaveamento: 24 → 12 → 6 → top 3 por votos totais → 1 campeão. */

export const ITENS_POR_BATALHA = 24;
export const TOTAL_RODADAS = 3;

export const RODADA_INFO = {
  1: { nome: "Quartas de final", confrontos: 12, tipo: "duelo" as const },
  2: { nome: "Semifinal", confrontos: 6, tipo: "duelo" as const },
  3: { nome: "Final", confrontos: 1, tipo: "final_tripla" as const },
} as const;

export type Rodada = 1 | 2 | 3;

export type JanelaRodada = {
  rodada: Rodada;
  inicio: Date;
  fim: Date;
};

/** Divide [inicio, fim] em N janelas iguais (uma por rodada). */
export function janelasRodadas(
  inicio: Date,
  fim: Date,
  total = TOTAL_RODADAS
): JanelaRodada[] {
  const t0 = inicio.getTime();
  const t1 = fim.getTime();
  if (!(t1 > t0)) {
    throw new Error("Encerramento deve ser depois do início.");
  }
  const slice = (t1 - t0) / total;
  const rodadas = Array.from({ length: total }, (_, i) => (i + 1) as Rodada);
  return rodadas.map((rodada) => ({
    rodada,
    inicio: new Date(t0 + slice * (rodada - 1)),
    fim: new Date(rodada === total ? t1 : t0 + slice * rodada),
  }));
}

export function embaralhar<T>(itens: T[], random = Math.random): T[] {
  const out = [...itens];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pareia em ordem: [0,1], [2,3], … */
export function parearIds(
  ids: string[]
): Array<{ item_a_id: string; item_b_id: string }> {
  if (ids.length % 2 !== 0) {
    throw new Error("Quantidade de itens deve ser par.");
  }
  const pares: Array<{ item_a_id: string; item_b_id: string }> = [];
  for (let i = 0; i < ids.length; i += 2) {
    pares.push({ item_a_id: ids[i], item_b_id: ids[i + 1] });
  }
  return pares;
}

/**
 * Vencedor pelo placar (2 lados).
 * Empate no confronto → maior total na batalha; ainda empatado → item A.
 */
export function escolherVencedor(
  itemAId: string,
  itemBId: string,
  votosA: number,
  votosB: number,
  totalA = 0,
  totalB = 0
): string {
  return escolherVencedorEntre(
    [itemAId, itemBId],
    new Map([
      [itemAId, votosA],
      [itemBId, votosB],
    ]),
    new Map([
      [itemAId, totalA],
      [itemBId, totalB],
    ])
  );
}

/**
 * Vencedor entre N candidatos.
 * 1) mais votos neste confronto
 * 2) empate → maior total de votos na batalha inteira
 * 3) ainda empate → ordem em `candidatos` (primeiro)
 */
export function escolherVencedorEntre(
  candidatos: string[],
  votosConfronto: Map<string, number>,
  votosTotais: Map<string, number> = new Map()
): string {
  if (!candidatos.length) {
    throw new Error("Sem candidatos.");
  }

  let melhorVotos = -1;
  for (const id of candidatos) {
    melhorVotos = Math.max(melhorVotos, votosConfronto.get(id) ?? 0);
  }
  const empatados = candidatos.filter(
    (id) => (votosConfronto.get(id) ?? 0) === melhorVotos
  );
  if (empatados.length === 1) return empatados[0];

  let melhorTotal = -1;
  for (const id of empatados) {
    melhorTotal = Math.max(melhorTotal, votosTotais.get(id) ?? 0);
  }
  const porTotal = empatados.filter(
    (id) => (votosTotais.get(id) ?? 0) === melhorTotal
  );
  return porTotal[0];
}

/**
 * Após a semi (6 vencedores), escolhe os 3 finalistas pelo total de votos
 * na batalha. Empate → ordem do chaveamento (`ordemChave`).
 */
export function escolherFinalistas(
  vencedoresSemi: string[],
  votosTotais: Map<string, number>,
  quantidade = 3
): string[] {
  if (vencedoresSemi.length < quantidade) {
    throw new Error(`É preciso de pelo menos ${quantidade} vencedores.`);
  }
  const ordem = new Map(vencedoresSemi.map((id, i) => [id, i]));
  return [...vencedoresSemi]
    .sort((a, b) => {
      const diff = (votosTotais.get(b) ?? 0) - (votosTotais.get(a) ?? 0);
      if (diff !== 0) return diff;
      return (ordem.get(a) ?? 0) - (ordem.get(b) ?? 0);
    })
    .slice(0, quantidade);
}

export function nomeRodada(rodada: number): string {
  if (rodada === 1 || rodada === 2 || rodada === 3) {
    return RODADA_INFO[rodada].nome;
  }
  return `Rodada ${rodada}`;
}

export function slugDeTitulo(titulo: string): string {
  const base = titulo
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return base || "batalha";
}

/** Garante slug único acrescentando sufixo curto. */
export function slugComSufixo(base: string, n: number): string {
  if (n <= 0) return base;
  return `${base}-${n}`;
}
