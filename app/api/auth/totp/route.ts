import { NextResponse } from "next/server";
import { lerDesafioTotp } from "@/lib/auth";
import { criarSessaoResposta, ipFrom } from "@/lib/auth-helpers";
import {
  colunaExclusaoAusente,
  exclusaoEmAndamento,
} from "@/lib/excluir-conta";
import { checarRateLimit } from "@/lib/rate-limit";
import { decifrarSegredo } from "@/lib/segredo";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { totpValido } from "@/lib/totp";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const rl = await checarRateLimit(ipFrom(req));
    if (!rl.ok) {
      return NextResponse.json(
        { erro: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { desafio?: unknown; codigo?: unknown };
    const desafio = typeof body.desafio === "string" ? body.desafio : "";
    const codigo = typeof body.codigo === "string" ? body.codigo : "";
    const padrinhoId = desafio ? await lerDesafioTotp(desafio) : null;

    if (!padrinhoId) {
      return NextResponse.json(
        { erro: "A confirmação expirou. Entre novamente." },
        { status: 401 }
      );
    }

    const supabase = getSupabase();
    let consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, telefone, ativo, totp_ativo, totp_secret, exclusao_solicitada_em"
      )
      .eq("id", padrinhoId)
      .maybeSingle();

    if (consulta.error && colunaExclusaoAusente(consulta.error)) {
      consulta = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, totp_ativo, totp_secret")
        .eq("id", padrinhoId)
        .maybeSingle();
    }

    const { data: padrinho, error } = consulta;

    if (error) {
      console.error(error);
      if (colunaSegurancaAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-seguranca.sql no banco para usar o Google Authenticator.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível confirmar o código." },
        { status: 500 }
      );
    }

    const contaOk =
      padrinho &&
      padrinho.totp_ativo &&
      (padrinho.ativo || exclusaoEmAndamento(padrinho));

    if (!contaOk) {
      return NextResponse.json(
        { erro: "Não foi possível confirmar o código." },
        { status: 401 }
      );
    }

    const secret = decifrarSegredo(padrinho!.totp_secret);
    if (!secret || !totpValido(secret, codigo)) {
      return NextResponse.json(
        { erro: "Código do autenticador inválido." },
        { status: 401 }
      );
    }

    return criarSessaoResposta(padrinho!, { existe: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao confirmar o código." },
      { status: 500 }
    );
  }
}
