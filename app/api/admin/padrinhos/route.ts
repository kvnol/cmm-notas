import { NextResponse } from "next/server";
import {
  adminGestaoAutorizado,
  colunaPapelAusente,
  normalizarPapel,
} from "@/lib/admin-auth";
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
    const senha = new URL(req.url).searchParams.get("senha");
    if (!(await adminGestaoAutorizado(req, senha))) {
      return NextResponse.json(
        { erro: "Não autorizado." },
        { status: 401, headers: NO_STORE }
      );
    }

    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503, headers: NO_STORE }
      );
    }

    const supabase = getSupabase();
    const consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, telefone, ativo, criado_em, ultimo_acesso_em, papel, eh_caster",
        { count: "exact" }
      )
      .order("criado_em", { ascending: false });

    let padrinhos = consulta.data as
      | Array<{
          id: string;
          nome: string;
          telefone: string;
          ativo: boolean;
          criado_em: string;
          ultimo_acesso_em: string | null;
          papel?: string | null;
          eh_caster?: boolean | null;
          admin?: boolean;
        }>
      | null;
    let error = consulta.error;
    let count = consulta.count;

    if (error && /eh_caster/i.test(error.message ?? "")) {
      const semCaster = await supabase
        .from("padrinhos")
        .select(
          "id, nome, telefone, ativo, criado_em, ultimo_acesso_em, papel",
          { count: "exact" }
        )
        .order("criado_em", { ascending: false });
      padrinhos = semCaster.data;
      error = semCaster.error;
      count = semCaster.count;
    }

    if (error && colunaPapelAusente(error)) {
      const legado = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, criado_em, ultimo_acesso_em, admin", {
          count: "exact",
        })
        .order("criado_em", { ascending: false });
      if (!legado.error) {
        padrinhos = (legado.data ?? []).map((p) => ({
          ...p,
          papel: p.admin ? "editor" : null,
        }));
        error = null;
        count = legado.count;
      } else if (/admin/i.test(legado.error.message ?? "")) {
        const fallback = await supabase
          .from("padrinhos")
          .select("id, nome, telefone, ativo, criado_em, ultimo_acesso_em", {
            count: "exact",
          })
          .order("criado_em", { ascending: false });
        padrinhos = fallback.data;
        error = fallback.error;
        count = fallback.count;
      } else {
        error = legado.error;
      }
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
        papel:
          normalizarPapel(p.papel) ??
          (p.admin ? "editor" : null),
        eh_caster: Boolean(p.eh_caster),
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
