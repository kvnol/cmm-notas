export type MediaPerfil = {
  media: number | null;
  qtd: number;
};

export type PadrinhoMediaTops = {
  id: string;
  nome: string;
  qtd: number;
  media: number;
};

export type RankingMediasTops = {
  maiores: PadrinhoMediaTops[];
  menores: PadrinhoMediaTops[];
};

export const RANKING_MEDIAS_TOPS_LIMITE = 10;

/** Média das notas recebidas nos tops, com uma casa decimal. */
export function mediaRecebidaTops(notas: number[]): MediaPerfil {
  const validas = notas.filter((nota) => Number.isFinite(nota));
  if (!validas.length) return { media: null, qtd: 0 };
  const soma = validas.reduce((acc, nota) => acc + nota, 0);
  return {
    media: Math.round((soma / validas.length) * 10) / 10,
    qtd: validas.length,
  };
}

function ordenarMaiores(a: PadrinhoMediaTops, b: PadrinhoMediaTops) {
  return (
    b.media - a.media ||
    b.qtd - a.qtd ||
    a.nome.localeCompare(b.nome, "pt-BR")
  );
}

function ordenarMenores(a: PadrinhoMediaTops, b: PadrinhoMediaTops) {
  return (
    a.media - b.media ||
    b.qtd - a.qtd ||
    a.nome.localeCompare(b.nome, "pt-BR")
  );
}

/** Top 10 de maiores e menores médias do perfil, pelas notas recebidas nos tops. */
export function montarRankingMediasTops(
  notas: { alvo_id: string; nota: number }[],
  padrinhos: { id: string; nome: string }[],
  limite = RANKING_MEDIAS_TOPS_LIMITE
): RankingMediasTops {
  const nomes = new Map(
    padrinhos
      .filter((p) => p.id && p.nome?.trim())
      .map((p) => [p.id, p.nome.trim()])
  );
  const acc = new Map<string, number[]>();

  for (const linha of notas) {
    if (!nomes.has(linha.alvo_id)) continue;
    const nota = Number(linha.nota);
    if (!Number.isFinite(nota)) continue;
    const lista = acc.get(linha.alvo_id) ?? [];
    lista.push(nota);
    acc.set(linha.alvo_id, lista);
  }

  const todos: PadrinhoMediaTops[] = [];
  for (const [id, valores] of acc) {
    const resumo = mediaRecebidaTops(valores);
    if (resumo.media == null) continue;
    todos.push({
      id,
      nome: nomes.get(id) ?? "Padrinho",
      qtd: resumo.qtd,
      media: resumo.media,
    });
  }

  return {
    maiores: [...todos].sort(ordenarMaiores).slice(0, limite),
    menores: [...todos].sort(ordenarMenores).slice(0, limite),
  };
}
