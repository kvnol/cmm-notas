import { NextResponse } from "next/server";
import { colunaAcoesLogAusente, type AcaoLogRow } from "@/lib/acao-log";
import { nivelAcesso, podeVerLog } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LIMITE_MAX = 100;

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const url = new URL(req.url);
    const senha = url.searchParams.get("senha");
    const nivel = await nivelAcesso(req, senha);
    if (!podeVerLog(nivel)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    let limite = Number(url.searchParams.get("limite") ?? "50");
    if (!Number.isFinite(limite) || limite < 1) limite = 50;
    limite = Math.min(limite, LIMITE_MAX);

    let offset = Number(url.searchParams.get("offset") ?? "0");
    if (!Number.isFinite(offset) || offset < 0) offset = 0;

    const categoria = url.searchParams.get("categoria");
    const resultado = url.searchParams.get("resultado");
    const busca = url.searchParams.get("busca")?.trim();

    let query = getSupabase()
      .from("acoes_log")
      .select(
        "id, criado_em, categoria, acao, resultado, ator_tipo, ator_id, ator_nome, alvo_tipo, alvo_id, alvo_rotulo, detalhe, erro_resumo, erro_detalhe, meta",
        { count: "exact" }
      )
      .order("criado_em", { ascending: false })
      .range(offset, offset + limite - 1);

    if (categoria) {
      query = query.eq("categoria", categoria);
    }
    if (resultado === "sucesso" || resultado === "erro") {
      query = query.eq("resultado", resultado);
    }
    if (busca) {
      const termo = busca.slice(0, 80).replace(/[%_,]/g, "");
      if (termo) {
        query = query.or(
          `detalhe.ilike.%${termo}%,alvo_rotulo.ilike.%${termo}%,ator_nome.ilike.%${termo}%,acao.ilike.%${termo}%`
        );
      }
    }

    const { data, error, count } = await query;

    if (error) {
      console.error(error);
      if (colunaAcoesLogAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-acoes-log.sql no banco para ver o log de ações.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Erro ao carregar o log." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      acoes: (data ?? []) as AcaoLogRow[],
      total: count ?? 0,
      limite,
      offset,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao carregar o log." },
      { status: 500 }
    );
  }
}