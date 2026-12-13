import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { cifrarSegredo, decifrarSegredo } from "@/lib/segredo";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { senhaConfere } from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import {
  formatarSegredo,
  gerarSegredoTotp,
  totpValido,
  uriTotp,
} from "@/lib/totp";

export const dynamic = "force-dynamic";

function erroMigracao() {
  return NextResponse.json(
    {
      erro: "Rode supabase/migrate-seguranca.sql no banco para ativar o Google Authenticator.",
    },
    { status: 503 }
  );
}

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para configurar o autenticador." },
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
      acao?: unknown;
      codigo?: unknown;
      senha?: unknown;
    };
    const acao = typeof body.acao === "string" ? body.acao : "";
    const codigo = typeof body.codigo === "string" ? body.codigo : "";
    const senha = typeof body.senha === "string" ? body.senha : "";

    const supabase = getSupabase();
    const { data: atual, error } = await supabase
      .from("padrinhos")
      .select("id, nome, senha_hash, totp_ativo, totp_secret, totp_pendente")
      .eq("id", session.sub)
      .eq("ativo", true)
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaSegurancaAusente(error)) return erroMigracao();
      return NextResponse.json(
        { erro: "Não foi possível configurar o autenticador." },
        { status: 500 }
      );
    }
    if (!atual) {
      return NextResponse.json(
        { erro: "Conta não encontrada ou desativada." },
        { status: 404 }
      );
    }

    if (acao === "iniciar") {
      if (!atual.senha_hash) {
        return NextResponse.json(
          { erro: "Cadastre uma senha e um e-mail antes de ativar o autenticador." },
          { status: 400 }
        );
      }
      if (atual.totp_ativo) {
        return NextResponse.json(
          { erro: "O Google Authenticator já está ativo." },
          { status: 400 }
        );
      }
      const secret = gerarSegredoTotp();
      const { error: erroSalvar } = await supabase
        .from("padrinhos")
        .update({ totp_pendente: cifrarSegredo(secret), totp_ativo: false })
        .eq("id", session.sub);
      if (erroSalvar) {
        console.error(erroSalvar);
        if (colunaSegurancaAusente(erroSalvar)) return erroMigracao();
        return NextResponse.json(
          { erro: "Não foi possível iniciar o autenticador." },
          { status: 500 }
        );
      }
      const otpauth = uriTotp(secret, session.nome);
      const qr = await QRCode.toDataURL(otpauth, { margin: 1, width: 220 });
      return NextResponse.json({
        ok: true,
        secret: formatarSegredo(secret),
        otpauth,
        qr,
      });
    }

    if (acao === "confirmar") {
      const secret = decifrarSegredo(atual.totp_pendente);
      if (!secret) {
        return NextResponse.json(
          { erro: "Inicie a configuração do autenticador novamente." },
          { status: 400 }
        );
      }
      if (!totpValido(secret, codigo)) {
        return NextResponse.json(
          { erro: "Código do autenticador inválido." },
          { status: 400 }
        );
      }
      const { error: erroSalvar } = await supabase
        .from("padrinhos")
        .update({
          totp_secret: cifrarSegredo(secret),
          totp_pendente: null,
          totp_ativo: true,
        })
        .eq("id", session.sub);
      if (erroSalvar) {
        console.error(erroSalvar);
        return NextResponse.json(
          { erro: "Não foi possível ativar o autenticador." },
          { status: 500 }
        );
      }
      logAcao({
        categoria: "seguranca",
        acao: "seguranca.totp_ativar",
        resultado: "sucesso",
        detalhe: "Google Authenticator ativado",
        ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      });
      return NextResponse.json({ ok: true, totp_ativo: true });
    }

    if (acao === "desativar") {
      if (!atual.totp_ativo) {
        return NextResponse.json(
          { erro: "O Google Authenticator não está ativo." },
          { status: 400 }
        );
      }
      const confere = await senhaConfere(senha, atual.senha_hash);
      if (!confere) {
        return NextResponse.json(
          { erro: "Senha atual incorreta." },
          { status: 400 }
        );
      }
      const secret = decifrarSegredo(atual.totp_secret);
      if (!secret || !totpValido(secret, codigo)) {
        return NextResponse.json(
          { erro: "Código do autenticador inválido." },
          { status: 400 }
        );
      }
      const { error: erroSalvar } = await supabase
        .from("padrinhos")
        .update({
          totp_secret: null,
          totp_pendente: null,
          totp_ativo: false,
        })
        .eq("id", session.sub);
      if (erroSalvar) {
        console.error(erroSalvar);
        return NextResponse.json(
          { erro: "Não foi possível desativar o autenticador." },
          { status: 500 }
        );
      }
      logAcao({
        categoria: "seguranca",
        acao: "seguranca.totp_desativar",
        resultado: "sucesso",
        detalhe: "Google Authenticator desativado",
        ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      });
      return NextResponse.json({ ok: true, totp_ativo: false });
    }

    return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao configurar o autenticador." },
      { status: 500 }
    );
  }
}
