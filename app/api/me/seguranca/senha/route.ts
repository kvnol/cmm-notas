import { NextResponse } from "next/server";
import { logAcao, mascararEmail } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import {
  hashSenha,
  normalizarEmail,
  senhaConfere,
  senhaValida,
} from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para cadastrar a senha." },
        { status: 401 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      email?: unknown;
      senha?: unknown;
      confirmacao?: unknown;
      senha_atual?: unknown;
    };

    const email =
      typeof body.email === "string" ? normalizarEmail(body.email) : null;
    const senha = typeof body.senha === "string" ? body.senha : "";
    const confirmacao =
      typeof body.confirmacao === "string" ? body.confirmacao : "";
    const senhaAtual =
      typeof body.senha_atual === "string" ? body.senha_atual : "";

    if (!email) {
      return NextResponse.json(
        { erro: "Informe um e-mail válido para recuperar a senha." },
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
    const { data: atual, error: erroAtual } = await supabase
      .from("padrinhos")
      .select("id, senha_hash, email")
      .eq("id", session.sub)
      .eq("ativo", true)
      .maybeSingle();

    if (erroAtual) {
      console.error(erroAtual);
      if (colunaSegurancaAusente(erroAtual)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-seguranca.sql no banco para cadastrar a senha.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível salvar a senha." },
        { status: 500 }
      );
    }

    if (!atual) {
      return NextResponse.json(
        { erro: "Conta não encontrada ou desativada." },
        { status: 404 }
      );
    }

    if (atual.senha_hash) {
      const confere = await senhaConfere(senhaAtual, atual.senha_hash);
      if (!confere) {
        return NextResponse.json(
          { erro: "Senha atual incorreta." },
          { status: 400 }
        );
      }
    }

    const { data: ocupado, error: erroEmail } = await supabase
      .from("padrinhos")
      .select("id")
      .eq("email", email)
      .neq("id", session.sub)
      .maybeSingle();

    if (erroEmail) {
      console.error(erroEmail);
      return NextResponse.json(
        { erro: "Não foi possível validar o e-mail." },
        { status: 500 }
      );
    }
    if (ocupado) {
      return NextResponse.json(
        { erro: "Este e-mail já está em uso." },
        { status: 409 }
      );
    }

    const senha_hash = await hashSenha(senha);
    const { error } = await supabase
      .from("padrinhos")
      .update({ email, senha_hash })
      .eq("id", session.sub)
      .eq("ativo", true);

    if (error) {
      console.error(error);
      if (error.code === "23505") {
        return NextResponse.json(
          { erro: "Este e-mail já está em uso." },
          { status: 409 }
        );
      }
      if (colunaSegurancaAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-seguranca.sql no banco para cadastrar a senha.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível salvar a senha." },
        { status: 500 }
      );
    }

    logAcao({
      categoria: "seguranca",
      acao: "seguranca.senha",
      resultado: "sucesso",
      detalhe: atual.senha_hash
        ? "Senha alterada"
        : "Senha e e-mail cadastrados",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      meta: { email: mascararEmail(email) },
    });

    return NextResponse.json({ ok: true, email });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao salvar a senha." },
      { status: 500 }
    );
  }
}
