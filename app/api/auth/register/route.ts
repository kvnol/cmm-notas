import { NextResponse } from "next/server";
import { codigoAcessoValido, exigeCodigoAcesso } from "@/lib/access-code";
import { logAcao } from "@/lib/acao-log";
import { notificarCadastroNovoPadrinho } from "@/lib/notificacoes";
import { criarSessaoResposta, ipFrom } from "@/lib/auth-helpers";
import { checarRateLimit } from "@/lib/rate-limit";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { normalizarTelefone } from "@/lib/telefone";
import { registerSchema } from "@/lib/validators";

/**
 * Cadastro no 1º acesso. Sem SMS/OTP — quem tiver o telefone + código
 * (se ACCESS_CODE estiver definido) entra. Rate limit por IP.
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
    const parsed = registerSchema.safeParse(body);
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

    if (exigeCodigoAcesso() && !codigoAcessoValido(parsed.data.codigo)) {
      return NextResponse.json(
        {
          erro: "Código inválido, confira com o grupo dos padrinhos",
        },
        { status: 403 }
      );
    }

    const supabase = getSupabase();

    let existenteConsulta = await supabase
      .from("padrinhos")
      .select("id, nome, telefone, ativo, senha_hash")
      .eq("telefone", telefone)
      .maybeSingle();

    if (
      existenteConsulta.error &&
      colunaSegurancaAusente(existenteConsulta.error)
    ) {
      existenteConsulta = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo")
        .eq("telefone", telefone)
        .maybeSingle();
    }

    const existente = existenteConsulta.data;

    if (existente) {
      // Conta em exclusão: o fluxo de login (check/senha) reativa; cadastro não.
      if (!existente.ativo) {
        return NextResponse.json(
          {
            erro:
              "Esta conta está desativada ou em exclusão. Entre com o telefone para reativar (se ainda estiver no prazo de 7 dias).",
          },
          { status: 403 }
        );
      }
      if ("senha_hash" in existente && existente.senha_hash) {
        return NextResponse.json({ existe: true, precisa_senha: true });
      }
      return criarSessaoResposta(existente, { existe: true });
    }

    const { data: criado, error } = await supabase
      .from("padrinhos")
      .insert({
        nome: parsed.data.nome.trim(),
        telefone,
        ativo: true,
        ultimo_acesso_em: new Date().toISOString(),
      })
      .select("id, nome, telefone")
      .single();

    if (error || !criado) {
      console.error(error);
      logAcao({
        categoria: "auth",
        acao: "auth.cadastro",
        resultado: "erro",
        detalhe: "Falha ao criar conta",
        ator: { tipo: "anon" },
        erro: { resumo: "Erro no banco.", detalhe: error },
      });
      return NextResponse.json(
        { erro: "Não foi possível concluir o cadastro." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "auth",
      acao: "auth.cadastro",
      resultado: "sucesso",
      detalhe: "Nova conta de padrinho",
      ator: { tipo: "padrinho", id: criado.id, nome: criado.nome },
    });

    await notificarCadastroNovoPadrinho({
      id: criado.id,
      nome: criado.nome,
    });

    return criarSessaoResposta(criado, { existe: false, criado: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao cadastrar." },
      { status: 500 }
    );
  }
}
