import { NextResponse } from "next/server";
import { adminAutorizado } from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { mascararTelefoneExibicao } from "@/lib/telefone";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const senha = new URL(req.url).searchParams.get("senha");
    if (!adminAutorizado(req, senha)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data: padrinhos, error } = await supabase
      .from("padrinhos")
      .select("id, nome, telefone, ativo, criado_em, ultimo_acesso_em")
      .order("criado_em", { ascending: false });

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao listar padrinhos." },
        { status: 500 }
      );
    }

    const ids = (padrinhos ?? []).map((p) => p.id);
    const contagem = new Map<string, number>();

    if (ids.length) {
      const { data: votos } = await supabase
        .from("votos")
        .select("padrinho_id")
        .in("padrinho_id", ids);

      for (const v of votos ?? []) {
        contagem.set(
          v.padrinho_id,
          (contagem.get(v.padrinho_id) ?? 0) + 1
        );
      }
    }

    const lista = (padrinhos ?? []).map((p) => ({
      id: p.id,
      nome: p.nome,
      telefone_mascarado: mascararTelefoneExibicao(p.telefone),
      telefone: p.telefone,
      ativo: p.ativo,
      criado_em: p.criado_em,
      ultimo_acesso_em: p.ultimo_acesso_em,
      qtd_votos: contagem.get(p.id) ?? 0,
    }));

    return NextResponse.json({
      total: lista.length,
      padrinhos: lista,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar padrinhos." },
      { status: 500 }
    );
  }
}
