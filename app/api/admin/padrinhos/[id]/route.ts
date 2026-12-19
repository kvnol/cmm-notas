import { NextResponse } from "next/server";
import { invalidarRanking } from "@/lib/ranking-cache";
import { logAcao, resolverAtor } from "@/lib/acao-log";
import {
  adminGestaoAutorizado,
  colunaPapelAusente,
  nivelAcesso,
  normalizarPapel,
  podeRemoverPadrinhoAlvo,
} from "@/lib/admin-auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { adminPadrinhoPatchSchema } from "@/lib/validators";

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const nivel = await nivelAcesso(req, body?.senha);
    if (!(await adminGestaoAutorizado(req, body?.senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const parsed = adminPadrinhoPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const update: {
      nome?: string;
      ativo?: boolean;
      eh_caster?: boolean;
    } = {};
    if (parsed.data.nome != null) update.nome = parsed.data.nome.trim();
    if (parsed.data.ativo != null) update.ativo = parsed.data.ativo;
    if (parsed.data.eh_caster != null) update.eh_caster = parsed.data.eh_caster;

    const supabase = getSupabase();
    const alvoAntes = await supabase
      .from("padrinhos")
      .select("id, nome, papel, ativo, eh_caster")
      .eq("id", params.id)
      .maybeSingle();

    const papelAlvo = normalizarPapel(alvoAntes.data?.papel);
    if (
      parsed.data.ativo === false &&
      !podeRemoverPadrinhoAlvo(nivel, papelAlvo)
    ) {
      const ator = await resolverAtor(req, body?.senha);
      logAcao({
        categoria: "admin",
        acao: "admin.desativar_negado",
        resultado: "erro",
        detalhe: "Tentativa de desativar administrador",
        ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
        alvo: {
          tipo: "padrinho",
          id: params.id,
          rotulo: alvoAntes.data?.nome,
        },
        erro: { resumo: "Só o master pode desativar outro admin." },
      });
      return NextResponse.json(
        {
          erro: "Só o master (/admin) pode desativar outro administrador.",
        },
        { status: 403 }
      );
    }
    let data: {
      id: string;
      nome: string;
      ativo: boolean;
      eh_caster?: boolean;
    } | null = null;
    let error: { message?: string } | null = null;

    {
      const upd = await supabase
        .from("padrinhos")
        .update(update)
        .eq("id", params.id)
        .select("id, nome, ativo, eh_caster")
        .maybeSingle();
      data = upd.data;
      error = upd.error;
      if (
        error &&
        update.eh_caster != null &&
        /eh_caster/i.test(error.message ?? "")
      ) {
        return NextResponse.json(
          {
            erro: "Coluna eh_caster ainda não existe. Rode a migration de casters.",
          },
          { status: 400 }
        );
      }
    }

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao atualizar padrinho." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Padrinho não encontrado." },
        { status: 404 }
      );
    }

    const ator = await resolverAtor(req, body?.senha);
    logAcao({
      categoria: "admin",
      acao: "admin.atualizar_padrinho",
      resultado: "sucesso",
      detalhe:
        parsed.data.ativo != null
          ? parsed.data.ativo
            ? "Padrinho reativado"
            : "Padrinho desativado"
          : "Nome do padrinho atualizado",
      ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
      alvo: { tipo: "padrinho", id: data.id, rotulo: data.nome },
      meta: {
        ativo: data.ativo,
        ...(parsed.data.nome != null ? { nome_alterado: true } : {}),
      },
    });

    invalidarRanking();
    return NextResponse.json({ ok: true, padrinho: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao atualizar padrinho." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    let senha: string | undefined;
    try {
      const body = await req.json();
      senha = body?.senha;
    } catch {
      senha = new URL(req.url).searchParams.get("senha") ?? undefined;
    }

    const nivel = await nivelAcesso(req, senha);
    if (!(await adminGestaoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const supabase = getSupabase();
    const alvo = await supabase
      .from("padrinhos")
      .select("id, nome, papel")
      .eq("id", params.id)
      .maybeSingle();

    if (alvo.error && !colunaPapelAusente(alvo.error)) {
      console.error(alvo.error);
    }

    const papelAlvo = normalizarPapel(alvo.data?.papel);
    if (!podeRemoverPadrinhoAlvo(nivel, papelAlvo)) {
      const ator = await resolverAtor(req, senha);
      logAcao({
        categoria: "admin",
        acao: "admin.remover_negado",
        resultado: "erro",
        detalhe: "Tentativa de remover administrador",
        ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
        alvo: {
          tipo: "padrinho",
          id: params.id,
          rotulo: alvo.data?.nome,
        },
        erro: { resumo: "Só o master pode remover outro admin." },
      });
      return NextResponse.json(
        {
          erro: "Só o master (/admin) pode remover outro administrador.",
        },
        { status: 403 }
      );
    }

    // votos têm ON DELETE CASCADE
    const { error } = await supabase
      .from("padrinhos")
      .delete()
      .eq("id", params.id);

    if (error) {
      console.error(error);
      const ator = await resolverAtor(req, senha);
      logAcao({
        categoria: "admin",
        acao: "admin.remover_padrinho",
        resultado: "erro",
        detalhe: "Falha ao remover padrinho",
        ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
        alvo: {
          tipo: "padrinho",
          id: params.id,
          rotulo: alvo.data?.nome,
        },
        erro: { resumo: "Erro no banco.", detalhe: error },
      });
      return NextResponse.json(
        { erro: "Erro ao remover padrinho." },
        { status: 500 }
      );
    }

    const ator = await resolverAtor(req, senha);
    logAcao({
      categoria: "admin",
      acao: "admin.remover_padrinho",
      resultado: "sucesso",
      detalhe: "Padrinho removido",
      ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
      alvo: {
        tipo: "padrinho",
        id: params.id,
        rotulo: alvo.data?.nome ?? params.id,
      },
    });

    invalidarRanking();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao remover padrinho." },
      { status: 500 }
    );
  }
}
