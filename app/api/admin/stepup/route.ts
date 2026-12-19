import { NextResponse } from "next/server";
import { papelDoPadrinho } from "@/lib/admin-auth";
import {
  criarTokenAdminStepup,
  getSession,
  setAdminStepupCookie,
} from "@/lib/auth";
import { ipFrom } from "@/lib/auth-helpers";
import { checarRateLimit } from "@/lib/rate-limit";
import { decifrarSegredo } from "@/lib/segredo";
import { senhaConfere } from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { totpValido } from "@/lib/totp";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ erro: "Faça login." }, { status: 401 });
    }

    const rl = await checarRateLimit(ipFrom(req), session.telefone);
    if (!rl.ok) {
      return NextResponse.json(
        { erro: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const papel = await papelDoPadrinho(session.sub);
    if (!papel) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const body = (await req.json()) as { senha?: unknown; codigo?: unknown };
    const senha = typeof body.senha === "string" ? body.senha : "";
    const codigo = typeof body.codigo === "string" ? body.codigo.trim() : "";
    if (!senha || !codigo) {
      return NextResponse.json(
        { erro: "Informe a senha e o código do autenticador." },
        { status: 400 }
      );
    }

    const { data, error } = await getSupabase()
      .from("padrinhos")
      .select("senha_hash, totp_ativo, totp_secret")
      .eq("id", session.sub)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { erro: "Não foi possível confirmar o acesso." },
        { status: 500 }
      );
    }

    if (!data.senha_hash) {
      return NextResponse.json(
        {
          erro: "Cadastre uma senha em Segurança antes de entrar no admin.",
        },
        { status: 403 }
      );
    }
    if (!data.totp_ativo || !data.totp_secret) {
      return NextResponse.json(
        {
          erro:
            "Ative o Google Authenticator em Segurança antes de entrar no admin.",
        },
        { status: 403 }
      );
    }

    const senhaOk = await senhaConfere(senha, data.senha_hash);
    if (!senhaOk) {
      return NextResponse.json(
        { erro: "Senha ou código inválidos." },
        { status: 401 }
      );
    }

    const secret = decifrarSegredo(data.totp_secret);
    if (!secret || !totpValido(secret, codigo)) {
      return NextResponse.json(
        { erro: "Senha ou código inválidos." },
        { status: 401 }
      );
    }

    const token = await criarTokenAdminStepup(session.sub);
    const res = NextResponse.json({ ok: true, papel });
    setAdminStepupCookie(res, token);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}
