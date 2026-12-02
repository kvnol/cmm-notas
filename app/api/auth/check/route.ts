import { NextResponse } from "next/server";
import { exigeCodigoAcesso } from "@/lib/access-code";
import { criarSessaoResposta, ipFrom } from "@/lib/auth-helpers";
import { checarRateLimit } from "@/lib/rate-limit";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { normalizarTelefone } from "@/lib/telefone";
import { telefoneSchema } from "@/lib/validators";

/**
 * Login/cadastro sem SMS/OTP — decisão consciente do projeto.
 * Quem souber o telefone de outro padrinho consegue entrar como ele.
 * Rate limit por IP mitiga varredura de telefones.
 */
export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        {
          erro:
            "Servidor sem Supabase configurado. Veja o README (.env.local).",
        },
        { status: 503 }
      );
    }

    const rl = checarRateLimit(ipFrom(req));
    if (!rl.ok) {
      return NextResponse.json(
        { erro: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = telefoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const telefone = normalizarTelefone(parsed.data.telefone);
    if (!telefone) {
      return NextResponse.json(
        { erro: "Informe um telefone válido." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: padrinho, error } = await supabase
      .from("padrinhos")
      .select("id, nome, telefone, ativo")
      .eq("telefone", telefone)
      .maybeSingle();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao verificar telefone." },
        { status: 500 }
      );
    }

    if (padrinho && !padrinho.ativo) {
      return NextResponse.json(
        { erro: "Esta conta está desativada. Fale com o admin." },
        { status: 403 }
      );
    }

    if (padrinho) {
      return criarSessaoResposta(padrinho, { existe: true });
    }

    return NextResponse.json({
      existe: false,
      exige_codigo: exigeCodigoAcesso(),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao verificar telefone." },
      { status: 500 }
    );
  }
}
