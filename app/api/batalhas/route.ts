import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  criarBatalha,
  existeBatalhaAtiva,
} from "@/lib/batalhas-service";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { criarBatalhaSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("batalhas")
      .select(
        "id, slug, titulo, status, rodada_atual, encerramento_em, rodada_fim_em, criado_em, criador_id, padrinhos(nome)"
      )
      .order("criado_em", { ascending: false });

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao listar batalhas." },
        { status: 500 }
      );
    }

    const batalhas = (data ?? []).map((b) => {
      const p = b.padrinhos as unknown as { nome: string } | null;
      return {
        id: b.id,
        slug: b.slug,
        titulo: b.titulo,
        status: b.status,
        rodada_atual: b.rodada_atual,
        encerramento_em: b.encerramento_em,
        rodada_fim_em: b.rodada_fim_em,
        criado_em: b.criado_em,
        criador_id: b.criador_id,
        criador_nome: p?.nome ?? "Padrinho",
      };
    });

    return NextResponse.json({
      batalhas,
      tem_ativa: batalhas.some((b) => b.status === "ativa"),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Servidor sem Supabase configurado." },
        { status: 503 }
      );
    }

    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para criar uma batalha." },
        { status: 401 }
      );
    }

    if (await existeBatalhaAtiva()) {
      return NextResponse.json(
        { erro: "Já existe uma batalha ativa. Aguarde o encerramento." },
        { status: 409 }
      );
    }

    const body = await req.json();
    const parsed = criarBatalhaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const batalha = await criarBatalha({
      titulo: parsed.data.titulo,
      encerramento_em: new Date(parsed.data.encerramento_em),
      criador_id: session.sub,
      itens: parsed.data.itens,
    });

    return NextResponse.json({ ok: true, batalha }, { status: 201 });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : "Erro ao criar batalha.";
    const status =
      msg.includes("ativa") || msg.includes("Encerramento") ? 400 : 500;
    return NextResponse.json({ erro: msg }, { status });
  }
}
