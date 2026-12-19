import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { ipFrom } from "@/lib/auth-helpers";
import { checarRateLimit } from "@/lib/rate-limit";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { hashSenha, hashToken, senhaValida } from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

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

    const body = (await req.json()) as {
      token?: unknown;
      senha?: unknown;
      confirmacao?: unknown;
    };
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const senha = typeof body.senha === "string" ? body.senha : "";
    const confirmacao =
      typeof body.confirmacao === "string" ? body.confirmacao : "";

    if (!token) {
      return NextResponse.json(
        { erro: "Link de recuperação inválido." },
        { status: 400 }
      );
    }
    if (!senhaValida(senha)) {
      return NextResponse.json(
        { erro: "A senha deve ter entre 8 e 72 caracteres." },
        { status: 400 }
      );
    }
    if (senha !== confirmacao) {
      return NextResponse.json(
        { erro: "As senhas não conferem." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: pedido, error } = await supabase
      .from("senha_recuperacao")
      .select("id, padrinho_id, expira_em, usado_em")
      .eq("token_hash", hashToken(token))
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaSegurancaAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-seguranca.sql no banco para recuperar a senha.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível redefinir a senha." },
        { status: 500 }
      );
    }

    if (
      !pedido ||
      pedido.usado_em ||
      new Date(pedido.expira_em).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { erro: "Este link expirou ou já foi usado." },
        { status: 400 }
      );
    }

    const senha_hash = await hashSenha(senha);
    const { error: erroSenha } = await supabase
      .from("padrinhos")
      .update({ senha_hash })
      .eq("id", pedido.padrinho_id)
      .eq("ativo", true);

    if (erroSenha) {
      console.error(erroSenha);
      return NextResponse.json(
        { erro: "Não foi possível redefinir a senha." },
        { status: 500 }
      );
    }

    await supabase
      .from("senha_recuperacao")
      .update({ usado_em: new Date().toISOString() })
      .eq("id", pedido.id);

    logAcao({
      categoria: "seguranca",
      acao: "auth.redefinir_senha",
      resultado: "sucesso",
      detalhe: "Senha redefinida pelo link de recuperação",
      ator: { tipo: "padrinho", id: pedido.padrinho_id },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao redefinir a senha." },
      { status: 500 }
    );
  }
}
