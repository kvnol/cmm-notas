import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  colunaNotificacoesAusente,
  type Notificacao,
  type TipoNotificacao,
} from "@/lib/notificacoes";
import {
  limitesDiaSaoPaulo,
  rotuloDiaNotificacao,
  ymdEmSaoPaulo,
} from "@/lib/notificacoes-pagina";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LIMITE_MAX = 50;
/** Teto de linhas por dia (proteção); um dia típico fica bem abaixo. */
const LIMITE_DIA = 200;

function mapearNotificacoes(
  rows: {
    id: string;
    tipo: string;
    texto: string;
    href: string;
    ator_nome: string | null;
    lida_em: string | null;
    criado_em: string;
  }[]
): Notificacao[] {
  return rows.map((n) => ({
    id: n.id,
    tipo: n.tipo as TipoNotificacao,
    texto: n.texto,
    href: n.href,
    ator_nome: n.ator_nome,
    lida: Boolean(n.lida_em),
    criado_em: n.criado_em,
  }));
}

/**
 * GET
 * - `?resumo=1` → só `nao_lidas` (polling do sino)
 * - `?antes=<iso>` → página do dia civil (BRT) imediatamente anterior a `antes`
 * - sem `antes` → dia da notificação mais recente (ou hoje se vazio)
 */
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { autenticado: false },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const url = new URL(req.url);
    const resumo = url.searchParams.get("resumo") === "1";
    const antesRaw = url.searchParams.get("antes");
    const supabase = getSupabase();

    const naoLidasQ = await supabase
      .from("notificacoes")
      .select("id", { count: "exact", head: true })
      .eq("destinatario_id", session.sub)
      .is("lida_em", null);

    if (naoLidasQ.error && colunaNotificacoesAusente(naoLidasQ.error)) {
      return NextResponse.json({
        autenticado: true,
        notificacoes: [],
        nao_lidas: 0,
        tem_mais: false,
        migracao_pendente: true,
      });
    }

    const nao_lidas = naoLidasQ.count ?? 0;

    if (resumo) {
      return NextResponse.json({
        autenticado: true,
        nao_lidas,
      });
    }

    let teto = new Date();
    if (antesRaw) {
      const parsed = new Date(antesRaw);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { erro: "Parâmetro antes inválido." },
          { status: 400 }
        );
      }
      teto = parsed;
    }

    // Âncora: notificação mais recente estritamente antes do teto
    const ancora = await supabase
      .from("notificacoes")
      .select("criado_em")
      .eq("destinatario_id", session.sub)
      .lt("criado_em", teto.toISOString())
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (ancora.error) {
      if (colunaNotificacoesAusente(ancora.error)) {
        return NextResponse.json({
          autenticado: true,
          notificacoes: [],
          nao_lidas: 0,
          tem_mais: false,
          migracao_pendente: true,
        });
      }
      console.error(ancora.error);
      return NextResponse.json(
        { erro: "Erro ao carregar notificações." },
        { status: 500 }
      );
    }

    if (!ancora.data?.criado_em) {
      return NextResponse.json({
        autenticado: true,
        notificacoes: [],
        nao_lidas,
        tem_mais: false,
        dia: null,
        dia_rotulo: null,
        antes: null,
      });
    }

    const ymd = ymdEmSaoPaulo(new Date(ancora.data.criado_em));
    const { inicio, fim } = limitesDiaSaoPaulo(ymd);

    const lista = await supabase
      .from("notificacoes")
      .select("id, tipo, texto, href, ator_nome, lida_em, criado_em")
      .eq("destinatario_id", session.sub)
      .gte("criado_em", inicio.toISOString())
      .lt("criado_em", fim.toISOString())
      .order("criado_em", { ascending: false })
      .limit(LIMITE_DIA);

    if (lista.error) {
      console.error(lista.error);
      return NextResponse.json(
        { erro: "Erro ao carregar notificações." },
        { status: 500 }
      );
    }

    const maisAntigas = await supabase
      .from("notificacoes")
      .select("id", { count: "exact", head: true })
      .eq("destinatario_id", session.sub)
      .lt("criado_em", inicio.toISOString());

    const notificacoes = mapearNotificacoes(lista.data ?? []);
    const antes = inicio.toISOString();

    return NextResponse.json(
      {
        autenticado: true,
        notificacoes,
        nao_lidas,
        tem_mais: (maisAntigas.count ?? 0) > 0,
        dia: ymd,
        dia_rotulo: rotuloDiaNotificacao(ymd),
        antes,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao carregar notificações." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      id?: unknown;
      ids?: unknown;
      todas?: unknown;
    };

    const agora = new Date().toISOString();
    const supabase = getSupabase();
    let query = supabase
      .from("notificacoes")
      .update({ lida_em: agora })
      .eq("destinatario_id", session.sub)
      .is("lida_em", null);

    if (body.todas === true) {
      // todas as não lidas do destinatário
    } else {
      const ids = Array.isArray(body.ids)
        ? body.ids.filter((x): x is string => typeof x === "string")
        : typeof body.id === "string"
          ? [body.id]
          : [];
      if (!ids.length) {
        return NextResponse.json(
          { erro: "Informe o id da notificação ou todas." },
          { status: 400 }
        );
      }
      query = query.in("id", ids.slice(0, LIMITE_MAX));
    }

    const { error } = await query;
    if (error) {
      if (colunaNotificacoesAusente(error)) {
        return NextResponse.json({ ok: true });
      }
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao marcar notificação." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao marcar notificação." },
      { status: 500 }
    );
  }
}
