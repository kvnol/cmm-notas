import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { logAcao, mascararEmail } from "@/lib/acao-log";
import { ipFrom } from "@/lib/auth-helpers";
import { enviarEmail, origemRequisicao } from "@/lib/email";
import { checarRateLimit } from "@/lib/rate-limit";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { hashToken, normalizarEmail } from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MENSAGEM =
  "Se existir uma conta com este e-mail, enviaremos um link de recuperação.";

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

    const body = (await req.json()) as { email?: unknown };
    const email =
      typeof body.email === "string" ? normalizarEmail(body.email) : null;
    if (!email) {
      return NextResponse.json(
        { erro: "Informe um e-mail válido." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: padrinho, error } = await supabase
      .from("padrinhos")
      .select("id, email, senha_hash, ativo")
      .eq("email", email)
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
      return NextResponse.json({ ok: true, mensagem: MENSAGEM });
    }

    const enviou =
      padrinho?.ativo && padrinho.senha_hash && padrinho.email;

    logAcao({
      categoria: "auth",
      acao: "auth.recuperar_senha",
      resultado: "sucesso",
      detalhe: "Pedido de recuperação de senha",
      ator: { tipo: "anon" },
      meta: {
        email: mascararEmail(email),
        processado: !!enviou,
      },
    });

    if (enviou) {
      const token = randomBytes(32).toString("hex");
      const expira = new Date(Date.now() + 60 * 60 * 1000).toISOString();

      await supabase
        .from("senha_recuperacao")
        .update({ usado_em: new Date().toISOString() })
        .eq("padrinho_id", padrinho.id)
        .is("usado_em", null);

      const { error: erroToken } = await supabase.from("senha_recuperacao").insert({
        padrinho_id: padrinho.id,
        token_hash: hashToken(token),
        expira_em: expira,
      });

      if (erroToken) {
        console.error(erroToken);
      } else {
        const link = `${origemRequisicao(req)}/redefinir-senha?token=${token}`;
        await enviarEmail({
          para: padrinho.email,
          assunto: "Recuperação de senha — Padrinhos CMM",
          texto: `Para criar uma nova senha, abra este link em até 1 hora:\n\n${link}\n\nSe você não pediu isso, ignore este e-mail.`,
        });
      }
    }

    return NextResponse.json({ ok: true, mensagem: MENSAGEM });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao pedir a recuperação." },
      { status: 500 }
    );
  }
}
