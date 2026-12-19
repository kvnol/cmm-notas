import { NextResponse } from "next/server";
import { exigeCodigoAcesso } from "@/lib/access-code";
import { criarSessaoResposta, ipFrom } from "@/lib/auth-helpers";
import {
  colunaExclusaoAusente,
  exclusaoEmAndamento,
} from "@/lib/excluir-conta";
import { checarRateLimit } from "@/lib/rate-limit";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { normalizarTelefone } from "@/lib/telefone";
import { telefoneSchema } from "@/lib/validators";

/**
 * Login/cadastro sem SMS/OTP — decisão consciente do projeto.
 * Quem ainda não cadastrou senha entra pelo telefone.
 * Quem já cadastrou senha precisa informá-la; se o autenticador estiver ativo,
 * o código do Google Authenticator é pedido em seguida.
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

    const rl = await checarRateLimit(ipFrom(req), telefone);
    if (!rl.ok) {
      return NextResponse.json(
        { erro: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    const supabase = getSupabase();
    let consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, telefone, ativo, senha_hash, papel, exclusao_solicitada_em"
      )
      .eq("telefone", telefone)
      .maybeSingle();

    if (consulta.error && colunaExclusaoAusente(consulta.error)) {
      consulta = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, senha_hash, papel")
        .eq("telefone", telefone)
        .maybeSingle();
    }

    if (consulta.error && colunaSegurancaAusente(consulta.error)) {
      consulta = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, papel")
        .eq("telefone", telefone)
        .maybeSingle();
    }

    if (consulta.error) {
      console.error(consulta.error);
      return NextResponse.json(
        { erro: "Erro ao verificar telefone." },
        { status: 500 }
      );
    }

    const padrinho = consulta.data as
      | {
          id: string;
          nome: string;
          telefone: string;
          ativo: boolean;
          senha_hash?: string | null;
          papel?: string | null;
          exclusao_solicitada_em?: string | null;
        }
      | null;

    if (padrinho && !padrinho.ativo && !exclusaoEmAndamento(padrinho)) {
      return NextResponse.json(
        { erro: "Esta conta está desativada. Fale com o admin." },
        { status: 403 }
      );
    }

    if (padrinho) {
      const exclusao = exclusaoEmAndamento(padrinho);
      const staff = padrinho.papel === "admin" || padrinho.papel === "editor";
      if (staff && !padrinho.senha_hash) {
        return NextResponse.json(
          {
            erro:
              "Conta de staff precisa de senha. Entre com a senha do painel, cadastre senha e autenticador em Segurança, e só então use o login da conta.",
          },
          { status: 403 }
        );
      }
      if (("senha_hash" in padrinho && padrinho.senha_hash) || staff) {
        return NextResponse.json({
          existe: true,
          precisa_senha: true,
          exclusao_pendente: exclusao || undefined,
        });
      }
      return criarSessaoResposta(padrinho, {
        existe: true,
        exclusao_pendente: exclusao || undefined,
      });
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
