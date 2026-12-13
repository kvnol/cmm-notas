import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  colunaNotificacoesAusente,
  type Notificacao,
  type TipoNotificacao,
} from "@/lib/notificacoes";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LIMITE_MAX = 50;

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ autenticado: false }, { status: 401 });
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const supabase = getSupabase();
    const lista = await supabase
      .from("notificacoes")
      .select("id, tipo, texto, href, ator_nome, lida_em, criado_em")
      .eq("destinatario_id", session.sub)
      .order("criado_em", { ascending: false })
      .limit(LIMITE_MAX);

    if (lista.error) {
      if (colunaNotificacoesAusente(lista.error)) {
        return NextResponse.json({
          autenticado: true,
          notificacoes: [],
          nao_lidas: 0,
          migracao_pendente: true,
        });
      }
      console.error(lista.error);
      return NextResponse.json(
        { erro: "Erro ao carregar notificações." },
        { status: 500 }
      );
    }

    const naoLidas = await supabase
      .from("notificacoes")
      .select("id", { count: "exact", head: true })
      .eq("destinatario_id", session.sub)
      .is("lida_em", null);

    const notificacoes: Notificacao[] = (lista.data ?? []).map((n) => ({
      id: n.id,
      tipo: n.tipo as TipoNotificacao,
      texto: n.texto,
      href: n.href,
      ator_nome: n.ator_nome,
      lida: Boolean(n.lida_em),
      criado_em: n.criado_em,
    }));

    return NextResponse.json({
      autenticado: true,
      notificacoes,
      nao_lidas: naoLidas.count ?? notificacoes.filter((n) => !n.lida).length,
    });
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