import { NextResponse } from "next/server";
import { adminAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { mascararTelefoneExibicao } from "@/lib/telefone";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
};

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503, headers: NO_STORE }
      );
    }

    const senha = new URL(req.url).searchParams.get("senha");
    if (!adminAutorizado(req, senha)) {
      return NextResponse.json(
        { erro: "Não autorizado." },
        { status: 401, headers: NO_STORE }
      );
    }

    const supabase = getSupabase();
    const consulta = await supabase
      .from("padrinhos")
      .select("id, nome, telefone, ativo, criado_em, ultimo_acesso_em, admin", {
        count: "exact",
      })
      .order("criado_em", { ascending: false });

    let padrinhos = consulta.data as
      | Array<{
          id: string;
          nome: string;
          telefone: string;
          ativo: boolean;
          criado_em: string;
          ultimo_acesso_em: string | null;
          admin?: boolean;
        }>
      | null;
    let error = consulta.error;
    let count = consulta.count;

    if (error && /admin/i.test(error.message ?? "")) {
      const fallback = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, criado_em, ultimo_acesso_em", {
          count: "exact",
        })
        .order("criado_em", { ascending: false });
      padrinhos = fallback.data;
      error = fallback.error;
      count = fallback.count;
    }

    if (error) {
      console.error("[admin/padrinhos]", error);
      return NextResponse.json(
        { erro: "Erro ao listar padrinhos.", detalhe: error.message },
        { status: 500, headers: NO_STORE }
      );
    }

    const contagem = new Map<string, number>();

    // Conta votos por padrinho (pagina para não perder acima do max-rows)
    let from = 0;
    const pageSize = 1000;
    for (;;) {
      const to = from + pageSize - 1;
      const { data: votos, error: votosErr } = await supabase
        .from("votos")
        .select("padrinho_id")
        .range(from, to);

      if (votosErr) {
        console.error("[admin/padrinhos] votos", votosErr);
        break;
      }
      if (!votos?.length) break;

      for (const v of votos) {
        contagem.set(v.padrinho_id, (contagem.get(v.padrinho_id) ?? 0) + 1);
      }

      if (votos.length < pageSize) break;
      from += pageSize;
    }

    const lista = (padrinhos ?? []).map((p) => {
      let telefone_mascarado = "****";
      try {
        telefone_mascarado = mascararTelefoneExibicao(p.telefone);
      } catch {
        // mantém ****
      }
      return {
        id: p.id,
        nome: p.nome,
        telefone_mascarado,
        telefone: p.telefone,
        ativo: p.ativo,
        criado_em: p.criado_em,
        ultimo_acesso_em: p.ultimo_acesso_em,
        admin: Boolean(p.admin),
        qtd_votos: contagem.get(p.id) ?? 0,
      };
    });

    return NextResponse.json(
      {
        total: count ?? lista.length,
        padrinhos: lista,
      },
      { headers: NO_STORE }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar padrinhos." },
      { status: 500, headers: NO_STORE }
    );
  }
}
