import {
  ITENS_POR_BATALHA,
  TOTAL_RODADAS,
  escolherFinalistas,
  escolherVencedorEntre,
  embaralhar,
  janelasRodadas,
  parearIds,
  slugComSufixo,
  slugDeTitulo,
  type Rodada,
} from "@/lib/batalhas";
import {
  notificarBatalhaNova,
  notificarBatalhaResultados,
  notificarBatalhaRodada,
} from "@/lib/notificacoes-engajamento";
import { getSupabase } from "@/lib/supabase";

export type BatalhaRow = {
  id: string;
  slug: string;
  titulo: string;
  criador_id: string;
  encerramento_em: string;
  rodada_atual: number;
  status: "ativa" | "encerrada";
  rodada_inicio_em: string;
  rodada_fim_em: string;
  criado_em: string;
  atualizado_em: string;
};

export type ItemRow = {
  id: string;
  batalha_id: string;
  titulo: string;
  imagem_url: string | null;
  ordem: number;
};

export type ConfrontoRow = {
  id: string;
  batalha_id: string;
  rodada: number;
  ordem: number;
  item_a_id: string;
  item_b_id: string;
  item_c_id: string | null;
  vencedor_id: string | null;
};

function candidatosDoConfronto(c: ConfrontoRow): string[] {
  const ids = [c.item_a_id, c.item_b_id];
  if (c.item_c_id) ids.push(c.item_c_id);
  return ids;
}

async function slugUnico(titulo: string): Promise<string> {
  const supabase = getSupabase();
  const base = slugDeTitulo(titulo);
  for (let n = 0; n < 20; n++) {
    const slug = slugComSufixo(base, n);
    const { data } = await supabase
      .from("batalhas")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!data) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function existeBatalhaAtiva(
  excetoId?: string
): Promise<boolean> {
  const supabase = getSupabase();
  let q = supabase
    .from("batalhas")
    .select("id")
    .eq("status", "ativa")
    .limit(1);
  if (excetoId) q = q.neq("id", excetoId);
  const { data } = await q.maybeSingle();
  return Boolean(data);
}

export async function criarBatalha(opts: {
  titulo: string;
  encerramento_em: Date;
  criador_id: string;
  itens: Array<{ titulo: string; imagem_url?: string | null }>;
}): Promise<BatalhaRow> {
  if (opts.itens.length !== ITENS_POR_BATALHA) {
    throw new Error(`A batalha precisa de exatamente ${ITENS_POR_BATALHA} itens.`);
  }
  if (await existeBatalhaAtiva()) {
    throw new Error("Já existe uma batalha ativa. Aguarde o encerramento.");
  }

  const agora = new Date();
  if (opts.encerramento_em.getTime() < agora.getTime() + 3 * 60 * 60 * 1000) {
    throw new Error("Encerramento deve ser pelo menos 3 horas no futuro.");
  }

  const janelas = janelasRodadas(agora, opts.encerramento_em);
  const slug = await slugUnico(opts.titulo);
  const supabase = getSupabase();

  const { data: batalha, error: errB } = await supabase
    .from("batalhas")
    .insert({
      slug,
      titulo: opts.titulo.trim(),
      criador_id: opts.criador_id,
      encerramento_em: opts.encerramento_em.toISOString(),
      rodada_atual: 1,
      status: "ativa",
      rodada_inicio_em: janelas[0].inicio.toISOString(),
      rodada_fim_em: janelas[0].fim.toISOString(),
    })
    .select("*")
    .single();

  if (errB || !batalha) {
    console.error(errB);
    if (errB?.code === "23505") {
      throw new Error("Já existe uma batalha ativa.");
    }
    throw new Error("Não foi possível criar a batalha.");
  }

  const itensShuffled = embaralhar(
    opts.itens.map((it, i) => ({
      titulo: it.titulo.trim(),
      imagem_url: it.imagem_url?.trim() || null,
      ordemOrig: i,
    }))
  );

  const { data: itens, error: errI } = await supabase
    .from("batalha_itens")
    .insert(
      itensShuffled.map((it, ordem) => ({
        batalha_id: batalha.id,
        titulo: it.titulo,
        imagem_url: it.imagem_url,
        ordem,
      }))
    )
    .select("*");

  if (errI || !itens || itens.length !== ITENS_POR_BATALHA) {
    console.error(errI);
    await supabase.from("batalhas").delete().eq("id", batalha.id);
    throw new Error("Não foi possível salvar os itens.");
  }

  const ordenados = [...itens].sort(
    (a, b) => (a as ItemRow).ordem - (b as ItemRow).ordem
  ) as ItemRow[];
  const pares = parearIds(ordenados.map((i) => i.id));

  const { error: errC } = await supabase.from("batalha_confrontos").insert(
    pares.map((p, ordem) => ({
      batalha_id: batalha.id,
      rodada: 1,
      ordem,
      item_a_id: p.item_a_id,
      item_b_id: p.item_b_id,
    }))
  );

  if (errC) {
    console.error(errC);
    await supabase.from("batalhas").delete().eq("id", batalha.id);
    throw new Error("Não foi possível montar os confrontos.");
  }

  const criada = batalha as BatalhaRow;
  await notificarBatalhaNova({
    slug: criada.slug,
    titulo: criada.titulo,
    criadorId: criada.criador_id,
  });
  return criada;
}

async function contarVotosConfronto(
  confrontoId: string
): Promise<Map<string, number>> {
  const supabase = getSupabase();
  const { data } = await supabase
    .from("batalha_votos")
    .select("item_id")
    .eq("confronto_id", confrontoId);
  const map = new Map<string, number>();
  for (const v of data ?? []) {
    const id = v.item_id as string;
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}

/** Soma de votos que cada item recebeu em toda a batalha. */
async function contarVotosTotaisBatalha(
  batalhaId: string
): Promise<Map<string, number>> {
  const supabase = getSupabase();
  const { data: confrontos } = await supabase
    .from("batalha_confrontos")
    .select("id")
    .eq("batalha_id", batalhaId);
  const ids = (confrontos ?? []).map((c) => c.id as string);
  const map = new Map<string, number>();
  if (!ids.length) return map;

  const { data: votos } = await supabase
    .from("batalha_votos")
    .select("item_id")
    .in("confronto_id", ids);

  for (const v of votos ?? []) {
    const id = v.item_id as string;
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}

type FechamentoRodada = {
  vencedores: string[];
  novos: Array<{
    confrontoId: string;
    vencedorId: string;
    candidatos: string[];
    titulos: Record<string, string>;
  }>;
};

async function mapaTitulosItens(
  ids: string[]
): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const { data } = await getSupabase()
    .from("batalha_itens")
    .select("id, titulo")
    .in("id", ids);
  const map: Record<string, string> = {};
  for (const row of data ?? []) {
    map[row.id] = row.titulo;
  }
  return map;
}

async function fecharRodadaAtual(
  batalha: BatalhaRow
): Promise<FechamentoRodada> {
  const supabase = getSupabase();
  const { data: confrontos, error } = await supabase
    .from("batalha_confrontos")
    .select("*")
    .eq("batalha_id", batalha.id)
    .eq("rodada", batalha.rodada_atual)
    .order("ordem", { ascending: true });

  if (error || !confrontos) {
    throw new Error("Erro ao carregar confrontos da rodada.");
  }

  const totais = await contarVotosTotaisBatalha(batalha.id);

  const vencedores: string[] = [];
  const novos: FechamentoRodada["novos"] = [];
  for (const c of confrontos as ConfrontoRow[]) {
    if (c.vencedor_id) {
      vencedores.push(c.vencedor_id);
      continue;
    }
    const counts = await contarVotosConfronto(c.id);
    const vencedor = escolherVencedorEntre(
      candidatosDoConfronto(c),
      counts,
      totais
    );
    const { error: errU } = await supabase
      .from("batalha_confrontos")
      .update({ vencedor_id: vencedor })
      .eq("id", c.id);
    if (errU) {
      console.error(errU);
      throw new Error("Erro ao definir vencedor.");
    }
    vencedores.push(vencedor);
    const candidatos = candidatosDoConfronto(c);
    novos.push({
      confrontoId: c.id,
      vencedorId: vencedor,
      candidatos,
      titulos: await mapaTitulosItens(candidatos),
    });
  }
  return { vencedores, novos };
}

async function avisarFechamentoRodada(
  batalha: BatalhaRow,
  fechamento: FechamentoRodada,
  opts: { encerrada: boolean; rodadaAberta?: number }
): Promise<void> {
  if (!fechamento.novos.length) return;
  await notificarBatalhaResultados({
    slug: batalha.slug,
    titulo: batalha.titulo,
    criadorId: batalha.criador_id,
    confrontos: fechamento.novos,
  });
  let campeao: string | undefined;
  if (opts.encerrada && fechamento.vencedores.length === 1) {
    const titulos = await mapaTitulosItens(fechamento.vencedores);
    campeao = titulos[fechamento.vencedores[0]];
  }
  await notificarBatalhaRodada({
    slug: batalha.slug,
    titulo: batalha.titulo,
    criadorId: batalha.criador_id,
    rodada: opts.rodadaAberta ?? batalha.rodada_atual,
    encerrada: opts.encerrada,
    campeao,
  });
}

async function abrirProximaRodada(
  batalha: BatalhaRow,
  vencedores: string[],
  opts?: { inicioImediato?: boolean }
): Promise<BatalhaRow> {
  const proxima = (batalha.rodada_atual + 1) as Rodada;
  const supabase = getSupabase();
  const encerramento = new Date(batalha.encerramento_em);
  const agora = new Date();

  let inicio: Date;
  let fim: Date;
  if (opts?.inicioImediato) {
    // Redistribui o tempo que ainda resta entre as rodadas que faltam
    const rodadasRestantes = TOTAL_RODADAS - batalha.rodada_atual;
    if (rodadasRestantes < 1) {
      throw new Error("Não há próxima rodada.");
    }
    if (encerramento.getTime() <= agora.getTime()) {
      throw new Error("O prazo da batalha já encerrou.");
    }
    const slice = (encerramento.getTime() - agora.getTime()) / rodadasRestantes;
    inicio = agora;
    fim = new Date(
      proxima === TOTAL_RODADAS
        ? encerramento.getTime()
        : agora.getTime() + slice
    );
  } else {
    const janelas = janelasRodadas(
      new Date(batalha.criado_em),
      encerramento
    );
    const janela = janelas.find((j) => j.rodada === proxima);
    if (!janela) throw new Error("Janela da próxima rodada inválida.");
    inicio = janela.inicio;
    fim = janela.fim;
  }

  if (proxima === 3) {
    // Semi termina com 6; finalistas = top 3 por votos totais na batalha
    if (vencedores.length !== 6) {
      throw new Error("A semifinal deve produzir 6 vencedores.");
    }
    const totais = await contarVotosTotaisBatalha(batalha.id);
    const finalistas = escolherFinalistas(vencedores, totais, 3);
    const { error: errC } = await supabase.from("batalha_confrontos").insert({
      batalha_id: batalha.id,
      rodada: 3,
      ordem: 0,
      item_a_id: finalistas[0],
      item_b_id: finalistas[1],
      item_c_id: finalistas[2],
    });
    if (errC) {
      console.error(errC);
      throw new Error("Erro ao abrir a final.");
    }
  } else {
    const pares = parearIds(vencedores);
    const { error: errC } = await supabase.from("batalha_confrontos").insert(
      pares.map((p, ordem) => ({
        batalha_id: batalha.id,
        rodada: proxima,
        ordem,
        item_a_id: p.item_a_id,
        item_b_id: p.item_b_id,
      }))
    );
    if (errC) {
      console.error(errC);
      throw new Error("Erro ao abrir próxima rodada.");
    }
  }

  const { data, error } = await supabase
    .from("batalhas")
    .update({
      rodada_atual: proxima,
      rodada_inicio_em: inicio.toISOString(),
      rodada_fim_em: fim.toISOString(),
    })
    .eq("id", batalha.id)
    .select("*")
    .single();

  if (error || !data) {
    console.error(error);
    throw new Error("Erro ao atualizar rodada.");
  }
  return data as BatalhaRow;
}

/**
 * Fecha a rodada atual na hora e abre a próxima (ou encerra na final).
 * Usado pelo criador/admin quando todos já votaram.
 */
export async function adiantarRodada(
  batalha: BatalhaRow
): Promise<BatalhaRow> {
  const atual = await garantirAvanco(batalha);
  if (atual.status !== "ativa") {
    throw new Error("Esta batalha já encerrou.");
  }

  const fechamento = await fecharRodadaAtual(atual);

  if (atual.rodada_atual >= TOTAL_RODADAS) {
    const encerrada = await encerrarBatalha(atual);
    await avisarFechamentoRodada(atual, fechamento, { encerrada: true });
    return encerrada;
  }

  const proxima = await abrirProximaRodada(atual, fechamento.vencedores, {
    inicioImediato: true,
  });
  await avisarFechamentoRodada(atual, fechamento, {
    encerrada: false,
    rodadaAberta: proxima.rodada_atual,
  });
  return proxima;
}

async function encerrarBatalha(batalha: BatalhaRow): Promise<BatalhaRow> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("batalhas")
    .update({ status: "encerrada" })
    .eq("id", batalha.id)
    .select("*")
    .single();
  if (error || !data) {
    console.error(error);
    throw new Error("Erro ao encerrar batalha.");
  }
  return data as BatalhaRow;
}

/**
 * Avança rodadas cujo prazo já passou (lazy, chamado em leitura/voto).
 */
export async function garantirAvanco(batalha: BatalhaRow): Promise<BatalhaRow> {
  let atual = batalha;
  const supabase = getSupabase();

  while (atual.status === "ativa") {
    const agora = Date.now();
    const fimRodada = new Date(atual.rodada_fim_em).getTime();
    const fimGeral = new Date(atual.encerramento_em).getTime();

    if (agora < fimRodada && agora < fimGeral) break;

    const fechamento = await fecharRodadaAtual(atual);

    if (atual.rodada_atual >= TOTAL_RODADAS || agora >= fimGeral) {
      const encerrada = await encerrarBatalha(atual);
      await avisarFechamentoRodada(atual, fechamento, { encerrada: true });
      atual = encerrada;
      break;
    }

    const anterior = atual;
    atual = await abrirProximaRodada(atual, fechamento.vencedores);
    await avisarFechamentoRodada(anterior, fechamento, {
      encerrada: false,
      rodadaAberta: atual.rodada_atual,
    });

    // Evita loop infinito se relógio/dados inconsistentes
    const { data: fresh } = await supabase
      .from("batalhas")
      .select("*")
      .eq("id", atual.id)
      .single();
    if (fresh) atual = fresh as BatalhaRow;
  }

  return atual;
}

export async function carregarBatalhaPorSlug(
  slug: string
): Promise<BatalhaRow | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("batalhas")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Erro ao buscar batalha.");
  }
  if (!data) return null;
  return garantirAvanco(data as BatalhaRow);
}

export type ItemDetalhe = {
  id: string;
  titulo: string;
  imagem_url: string | null;
  votos: number;
};

export type ConfrontoDetalhe = {
  id: string;
  rodada: number;
  ordem: number;
  item_a: ItemDetalhe;
  item_b: ItemDetalhe;
  item_c: ItemDetalhe | null;
  vencedor_id: string | null;
  meu_voto_item_id: string | null;
  total_votos: number;
};

export async function montarDetalhe(
  batalha: BatalhaRow,
  padrinhoId?: string | null
): Promise<{
  batalha: BatalhaRow;
  criador_nome: string;
  itens: ItemRow[];
  confrontos: ConfrontoDetalhe[];
  podio: Array<{ id: string; titulo: string; imagem_url: string | null }>;
}> {
  const supabase = getSupabase();

  const [{ data: criador }, { data: itens }, { data: confrontos }] =
    await Promise.all([
      supabase
        .from("padrinhos")
        .select("nome")
        .eq("id", batalha.criador_id)
        .maybeSingle(),
      supabase
        .from("batalha_itens")
        .select("*")
        .eq("batalha_id", batalha.id)
        .order("ordem", { ascending: true }),
      supabase
        .from("batalha_confrontos")
        .select("*")
        .eq("batalha_id", batalha.id)
        .order("rodada", { ascending: true })
        .order("ordem", { ascending: true }),
    ]);

  const itensMap = new Map(
    ((itens ?? []) as ItemRow[]).map((i) => [i.id, i])
  );
  const confrontoIds = ((confrontos ?? []) as ConfrontoRow[]).map((c) => c.id);

  const votosPorConfronto = new Map<string, Map<string, number>>();
  const meuVoto = new Map<string, string>();

  if (confrontoIds.length) {
    // Pagina para não truncar no limite padrão do PostgREST (~1000).
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data: votos, error: erroVotos } = await supabase
        .from("batalha_votos")
        .select("confronto_id, item_id, padrinho_id")
        .in("confronto_id", confrontoIds)
        .range(from, from + pageSize - 1);
      if (erroVotos) {
        console.error(erroVotos);
        break;
      }
      if (!votos?.length) break;
      for (const v of votos) {
        let m = votosPorConfronto.get(v.confronto_id);
        if (!m) {
          m = new Map();
          votosPorConfronto.set(v.confronto_id, m);
        }
        m.set(v.item_id, (m.get(v.item_id) ?? 0) + 1);
        if (padrinhoId && v.padrinho_id === padrinhoId) {
          meuVoto.set(v.confronto_id, v.item_id);
        }
      }
      if (votos.length < pageSize) break;
    }
  }

  const detalhe: ConfrontoDetalhe[] = ((confrontos ?? []) as ConfrontoRow[]).map(
    (c) => {
      const counts = votosPorConfronto.get(c.id) ?? new Map();
      const a = itensMap.get(c.item_a_id);
      const b = itensMap.get(c.item_b_id);
      // Suspense: na fase aberta os totais ficam ocultos até fechar a rodada.
      const faseAberta =
        batalha.status === "ativa" &&
        c.rodada === batalha.rodada_atual &&
        !c.vencedor_id;
      const votosA = faseAberta ? 0 : counts.get(c.item_a_id) ?? 0;
      const votosB = faseAberta ? 0 : counts.get(c.item_b_id) ?? 0;
      let item_c: ItemDetalhe | null = null;
      let votosC = 0;
      if (c.item_c_id) {
        const cc = itensMap.get(c.item_c_id);
        votosC = faseAberta ? 0 : counts.get(c.item_c_id) ?? 0;
        item_c = {
          id: c.item_c_id,
          titulo: cc?.titulo ?? "?",
          imagem_url: cc?.imagem_url ?? null,
          votos: votosC,
        };
      }
      return {
        id: c.id,
        rodada: c.rodada,
        ordem: c.ordem,
        item_a: {
          id: c.item_a_id,
          titulo: a?.titulo ?? "?",
          imagem_url: a?.imagem_url ?? null,
          votos: votosA,
        },
        item_b: {
          id: c.item_b_id,
          titulo: b?.titulo ?? "?",
          imagem_url: b?.imagem_url ?? null,
          votos: votosB,
        },
        item_c,
        vencedor_id: c.vencedor_id,
        meu_voto_item_id: meuVoto.get(c.id) ?? null,
        total_votos: votosA + votosB + votosC,
      };
    }
  );

  const podio: Array<{
    id: string;
    titulo: string;
    imagem_url: string | null;
    lugar: number;
  }> = [];
  const final = detalhe.find((c) => c.rodada === 3);
  if (final?.vencedor_id) {
    const finalistas = [final.item_a, final.item_b, final.item_c].filter(
      (x): x is ItemDetalhe => Boolean(x)
    );
    const ordenados = [...finalistas].sort((a, b) => {
      if (a.id === final.vencedor_id) return -1;
      if (b.id === final.vencedor_id) return 1;
      return b.votos - a.votos;
    });
    ordenados.forEach((it, i) => {
      podio.push({
        id: it.id,
        titulo: it.titulo,
        imagem_url: it.imagem_url,
        lugar: i + 1,
      });
    });
  }

  return {
    batalha,
    criador_nome: (criador as { nome?: string } | null)?.nome ?? "Padrinho",
    itens: (itens ?? []) as ItemRow[],
    confrontos: detalhe,
    podio,
  };
}

export async function registrarVoto(opts: {
  batalha: BatalhaRow;
  confrontoId: string;
  itemId: string;
  padrinhoId: string;
}): Promise<void> {
  const batalha = await garantirAvanco(opts.batalha);
  if (batalha.status !== "ativa") {
    throw new Error("Esta batalha já encerrou.");
  }

  const agora = Date.now();
  if (agora > new Date(batalha.rodada_fim_em).getTime()) {
    throw new Error("A rodada atual já encerrou.");
  }

  const supabase = getSupabase();
  const { data: confronto, error } = await supabase
    .from("batalha_confrontos")
    .select("*")
    .eq("id", opts.confrontoId)
    .eq("batalha_id", batalha.id)
    .maybeSingle();

  if (error || !confronto) {
    throw new Error("Confronto não encontrado.");
  }

  const c = confronto as ConfrontoRow;
  if (c.rodada !== batalha.rodada_atual) {
    throw new Error("Só é possível votar na rodada atual.");
  }
  if (c.vencedor_id) {
    throw new Error("Este confronto já foi decidido.");
  }
  const validos = candidatosDoConfronto(c);
  if (!validos.includes(opts.itemId)) {
    throw new Error("Item inválido para este confronto.");
  }

  const { error: errV } = await supabase.from("batalha_votos").upsert(
    {
      confronto_id: opts.confrontoId,
      padrinho_id: opts.padrinhoId,
      item_id: opts.itemId,
      atualizado_em: new Date().toISOString(),
    },
    { onConflict: "confronto_id,padrinho_id" }
  );

  if (errV) {
    console.error(errV);
    throw new Error("Não foi possível registrar o voto.");
  }
}

export async function listarVotantes(
  confrontoId: string,
  itemId: string
): Promise<Array<{ id: string; nome: string }>> {
  const supabase = getSupabase();
  // Contagem e nomes na mesma base: só as linhas de voto (sem join),
  // depois resolve os nomes — evita divergir do contador do confronto.
  const { data: votos, error } = await supabase
    .from("batalha_votos")
    .select("padrinho_id")
    .eq("confronto_id", confrontoId)
    .eq("item_id", itemId);

  if (error) {
    console.error(error);
    throw new Error("Erro ao listar votantes.");
  }

  const ids = [...new Set((votos ?? []).map((v) => String(v.padrinho_id)))];
  if (!ids.length) return [];

  const nomes = new Map<string, string>();
  const { data: padrinhos, error: erroP } = await supabase
    .from("padrinhos")
    .select("id, nome")
    .in("id", ids);

  if (erroP) {
    console.error(erroP);
  } else {
    for (const p of padrinhos ?? []) {
      nomes.set(String(p.id), String(p.nome ?? "Padrinho"));
    }
  }

  return ids
    .map((id) => ({
      id,
      nome: nomes.get(id) ?? "Padrinho",
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
