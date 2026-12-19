import { perfilHref } from "@/lib/padrinhos-perfil-shared";
import { getSupabase } from "@/lib/supabase";
import {
  colunaNotificacoesAusente,
  textoCasterPrograma,
  textoNovoAlbum,
  textoNovoPadrinho,
  textoPapelStaff,
  type CriarNotificacaoInput,
  type TipoNotificacao,
} from "@/lib/notificacoes-shared";

export * from "@/lib/notificacoes-shared";

export async function jaNotificouRecentemente(opts: {
  destinatarioId: string;
  tipo: TipoNotificacao;
  recursoId: string;
  horas: number;
}): Promise<boolean> {
  try {
    const desde = new Date(Date.now() - opts.horas * 3600 * 1000).toISOString();
    const { data, error } = await getSupabase()
      .from("notificacoes")
      .select("id")
      .eq("destinatario_id", opts.destinatarioId)
      .eq("tipo", opts.tipo)
      .eq("recurso_id", opts.recursoId)
      .gte("criado_em", desde)
      .limit(1);
    if (error) {
      if (!colunaNotificacoesAusente(error)) console.error(error);
      return false;
    }
    return Boolean(data?.length);
  } catch {
    return false;
  }
}

export async function criarNotificacao(
  input: CriarNotificacaoInput
): Promise<void> {
  const atorId = input.atorId ?? null;
  if (
    atorId &&
    input.destinatarioId === atorId &&
    !input.permitirAuto
  ) {
    return;
  }
  const texto = input.texto.trim().slice(0, 280);
  if (!texto) return;
  try {
    const { error } = await getSupabase().from("notificacoes").upsert(
      {
        destinatario_id: input.destinatarioId,
        ator_id: atorId,
        ator_nome: input.atorNome.slice(0, 80),
        tipo: input.tipo,
        texto,
        href: input.href.slice(0, 300),
        recurso_id: input.recursoId.slice(0, 120),
        lida_em: null,
        criado_em: new Date().toISOString(),
      },
      { onConflict: "destinatario_id,tipo,ator_id,recurso_id" }
    );
    if (error && !colunaNotificacoesAusente(error)) {
      console.error("[notificacoes]", error);
    }
  } catch (e) {
    console.error("[notificacoes] falha ao criar", e);
  }
}

/** Avisa o padrinho que ganhou papel de staff (admin/editor). */
export async function notificarPapelStaff(opts: {
  padrinhoId: string;
  papel: "admin" | "editor";
  atorId?: string | null;
  atorNome?: string | null;
}): Promise<void> {
  try {
    const atorId = opts.atorId ?? opts.padrinhoId;
    await criarNotificacao({
      destinatarioId: opts.padrinhoId,
      atorId,
      atorNome: opts.atorNome?.trim() || "Padrinhos CMM",
      tipo: "papel_staff",
      texto: textoPapelStaff(opts.papel),
      href: "/perfil",
      recursoId: opts.papel,
      permitirAuto: true,
    });
  } catch (e) {
    console.error("[notificacoes] papel staff", e);
  }
}

/** Avisa o padrinho que foi vinculado como caster num programa (álbum). */
export async function notificarCasterPrograma(opts: {
  padrinhoId: string;
  albumSlug: string;
  banda: string;
  album: string;
  nota: number;
  atorId?: string | null;
  atorNome?: string | null;
}): Promise<void> {
  try {
    const atorId = opts.atorId ?? opts.padrinhoId;
    await criarNotificacao({
      destinatarioId: opts.padrinhoId,
      atorId,
      atorNome: opts.atorNome?.trim() || "Padrinhos CMM",
      tipo: "caster_programa",
      texto: textoCasterPrograma(opts.banda, opts.album, opts.nota),
      href: `/album/${opts.albumSlug}`,
      recursoId: opts.albumSlug.slice(0, 120),
      permitirAuto: true,
    });
  } catch (e) {
    console.error("[notificacoes] caster programa", e);
  }
}

async function idsPadrinhosAtivos(excetoId?: string): Promise<string[]> {
  const supabase = getSupabase();
  const ids: string[] = [];
  const pagina = 1000;
  for (let from = 0; ; from += pagina) {
    let query = supabase
      .from("padrinhos")
      .select("id")
      .eq("ativo", true)
      .range(from, from + pagina - 1);
    if (excetoId) query = query.neq("id", excetoId);
    const { data, error } = await query;
    if (error) {
      console.error("[notificacoes] listar padrinhos", error);
      return ids;
    }
    if (!data?.length) break;
    ids.push(...data.map((d) => d.id));
    if (data.length < pagina) break;
  }
  return ids;
}

export async function notificarTodosPadrinhos(opts: {
  tipo: TipoNotificacao;
  texto: string;
  href: string;
  recursoId: string;
  atorId?: string | null;
  atorNome?: string | null;
  excetoId?: string;
}): Promise<void> {
  const texto = opts.texto.trim().slice(0, 280);
  if (!texto) return;
  const ids = await idsPadrinhosAtivos(opts.excetoId);
  if (!ids.length) return;
  const agora = new Date().toISOString();
  const lote = 100;
  const supabase = getSupabase();
  for (let i = 0; i < ids.length; i += lote) {
    const linhas = ids.slice(i, i + lote).map((destinatario_id) => ({
      destinatario_id,
      ator_id: opts.atorId ?? null,
      ator_nome: opts.atorNome?.slice(0, 80) ?? null,
      tipo: opts.tipo,
      texto,
      href: opts.href.slice(0, 300),
      recurso_id: opts.recursoId.slice(0, 120),
      lida_em: null,
      criado_em: agora,
    }));
    const { error } = await supabase.from("notificacoes").insert(linhas);
    if (error && !colunaNotificacoesAusente(error)) {
      console.error("[notificacoes] lote", error);
    }
  }
}

/** Avisa todos os padrinhos ativos (exceto o recém-cadastrado). */
export async function notificarCadastroNovoPadrinho(opts: {
  id: string;
  nome: string;
}): Promise<void> {
  try {
    await notificarTodosPadrinhos({
      tipo: "novo_padrinho",
      texto: textoNovoPadrinho(opts.nome),
      href: perfilHref(opts.id),
      recursoId: opts.id,
      atorId: opts.id,
      atorNome: opts.nome,
      excetoId: opts.id,
    });
  } catch (e) {
    console.error("[notificacoes] cadastro", e);
  }
}

/** Avisa todos os padrinhos ativos sobre álbuns novos no catálogo. */
export async function notificarNovosAlbuns(
  albuns: { slug: string; banda: string; album: string }[]
): Promise<void> {
  if (!albuns.length) return;
  try {
    for (const a of albuns) {
      await notificarTodosPadrinhos({
        tipo: "novo_album",
        texto: textoNovoAlbum(a.banda, a.album),
        href: `/album/${a.slug}`,
        recursoId: a.slug,
        atorNome: "Padrinhos CMM",
      });
    }
  } catch (e) {
    console.error("[notificacoes] novos álbuns", e);
  }
}
