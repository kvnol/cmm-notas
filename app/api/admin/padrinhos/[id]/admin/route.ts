import { NextResponse } from "next/server";
import { logAcao, resolverAtor } from "@/lib/acao-log";
import {
  colunaPapelAusente,
  nivelAcesso,
  normalizarPapel,
  podeAlterarAdminAlvo,
  podeDefinirPapel,
} from "@/lib/admin-auth";
import { notificarPapelStaff } from "@/lib/notificacoes";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const nivel = await nivelAcesso(req, body?.senha);
    if (!podeDefinirPapel(nivel)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    let papel = normalizarPapel(body?.papel);
    if (body?.papel === null || body?.papel === "") {
      papel = null;
    } else if (typeof body?.admin === "boolean" && body.papel == null) {
      // Compat com o toggle antigo.
      papel = body.admin ? "editor" : null;
    } else if (body?.papel != null && papel == null) {
      return NextResponse.json(
        { erro: "Papel inválido. Use admin, editor ou null." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const existente = await supabase
      .from("padrinhos")
      .select("id, nome, papel")
      .eq("id", params.id)
      .maybeSingle();

    if (existente.error && !colunaPapelAusente(existente.error)) {
      console.error(existente.error);
    }

    const papelAtual = normalizarPapel(existente.data?.papel);
    const rebaixaAdmin =
      papelAtual === "admin" && papel !== "admin";
    if (rebaixaAdmin && !podeAlterarAdminAlvo(nivel, papelAtual)) {
      const ator = await resolverAtor(req, body?.senha);
      logAcao({
        categoria: "admin",
        acao: "admin.papel_negado",
        resultado: "erro",
        detalhe: "Tentativa de alterar papel de outro admin",
        ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
        alvo: {
          tipo: "padrinho",
          id: params.id,
          rotulo: existente.data?.nome ?? params.id,
        },
        erro: { resumo: "Só o master (/admin) pode alterar outro admin." },
        meta: { papel_novo: papel ?? "sem_papel" },
      });
      return NextResponse.json(
        {
          erro: "Só o master (/admin) pode alterar ou remover o papel de outro administrador.",
        },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("padrinhos")
      .update({ papel })
      .eq("id", params.id)
      .select("id, nome, papel")
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaPapelAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-padrinhos-papel.sql no banco para definir papéis.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Erro ao atualizar o papel do padrinho." },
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
      acao: "admin.definir_papel",
      resultado: "sucesso",
      detalhe: `Papel atualizado para ${papel ?? "membro"}`,
      ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
      alvo: { tipo: "padrinho", id: data.id, rotulo: data.nome },
      meta: { papel_anterior: papelAtual, papel_novo: papel },
    });

    if (
      (papel === "admin" || papel === "editor") &&
      papel !== papelAtual
    ) {
      void notificarPapelStaff({
        padrinhoId: data.id,
        papel,
        atorId: ator.id ?? null,
        atorNome: ator.nome ?? "Padrinhos CMM",
      });
    }

    return NextResponse.json({ ok: true, padrinho: data });
  } catch (e) {
    console.error(e);
    const ator = await resolverAtor(req).catch(() => ({
      tipo: "anon" as const,
    }));
    logAcao({
      categoria: "admin",
      acao: "admin.definir_papel",
      resultado: "erro",
      detalhe: "Falha ao atualizar papel",
      ator: {
        tipo: ator.tipo,
        id: "id" in ator ? ator.id : undefined,
        nome: "nome" in ator ? ator.nome : undefined,
      },
      erro: {
        resumo: "Erro interno.",
        detalhe: e,
      },
    });
    return NextResponse.json(
      { erro: "Erro interno ao atualizar o papel." },
      { status: 500 }
    );
  }
}
