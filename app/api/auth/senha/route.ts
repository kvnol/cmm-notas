import { NextResponse } from "next/server";
import { criarDesafioTotp } from "@/lib/auth";
import { logAcao, mascararTelefone } from "@/lib/acao-log";
import { criarSessaoResposta, ipFrom } from "@/lib/auth-helpers";
import {
  colunaExclusaoAusente,
  exclusaoEmAndamento,
} from "@/lib/excluir-conta";
import { checarRateLimit } from "@/lib/rate-limit";
import { colunaSegurancaAusente } from "@/lib/seguranca";
import { senhaConfere } from "@/lib/senha";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { normalizarTelefone } from "@/lib/telefone";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = (await req.json()) as { telefone?: unknown; senha?: unknown };
    const telefone =
      typeof body.telefone === "string"
        ? normalizarTelefone(body.telefone)
        : null;
    const senha = typeof body.senha === "string" ? body.senha : "";

    const rlTel = await checarRateLimit(ipFrom(req), telefone);
    if (!rlTel.ok) {
      return NextResponse.json(
        { erro: "Muitas tentativas. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    if (!telefone || !senha) {
      return NextResponse.json(
        { erro: "Informe telefone e senha." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    let consulta = await supabase
      .from("padrinhos")
      .select(
        "id, nome, telefone, ativo, senha_hash, totp_ativo, exclusao_solicitada_em"
      )
      .eq("telefone", telefone)
      .maybeSingle();

    if (consulta.error && colunaExclusaoAusente(consulta.error)) {
      consulta = await supabase
        .from("padrinhos")
        .select("id, nome, telefone, ativo, senha_hash, totp_ativo")
        .eq("telefone", telefone)
        .maybeSingle();
    }

    const { data: padrinho, error } = consulta;

    if (error) {
      console.error(error);
      if (colunaSegurancaAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-seguranca.sql no banco para usar senha no login.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível entrar." },
        { status: 500 }
      );
    }

    const podeEntrar =
      padrinho &&
      padrinho.senha_hash &&
      (padrinho.ativo || exclusaoEmAndamento(padrinho));

    if (!podeEntrar) {
      return NextResponse.json(
        { erro: "Telefone ou senha inválidos." },
        { status: 401 }
      );
    }

    const ok = await senhaConfere(senha, padrinho!.senha_hash!);
    if (!ok) {
      logAcao({
        categoria: "auth",
        acao: "auth.login_senha",
        resultado: "erro",
        detalhe: "Senha incorreta no login",
        ator: { tipo: "anon" },
        meta: { telefone: mascararTelefone(telefone) },
        erro: { resumo: "Telefone ou senha inválidos." },
      });
      return NextResponse.json(
        { erro: "Telefone ou senha inválidos." },
        { status: 401 }
      );
    }

    if (padrinho!.totp_ativo) {
      const desafio = await criarDesafioTotp(padrinho!.id);
      return NextResponse.json({ ok: true, precisa_totp: true, desafio });
    }

    return criarSessaoResposta(padrinho!, { existe: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao entrar." },
      { status: 500 }
    );
  }
}
