import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  criarToken,
  getSession,
  setSessionCookie,
} from "@/lib/auth";
import {
  carregarPerfilEditavel,
  colunaPerfilAusente,
  fotoValida,
  limparTopLista,
  prepararRedes,
} from "@/lib/padrinhos-perfil";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { perfilCompletoSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { erro: "Faça login para ver o perfil." },
      { status: 401 }
    );
  }
  if (!supabaseConfigured()) {
    return NextResponse.json(
      { erro: "Supabase não configurado." },
      { status: 503 }
    );
  }
  const perfil = await carregarPerfilEditavel(session.sub);
  if (!perfil) {
    return NextResponse.json(
      { erro: "Conta não encontrada ou desativada." },
      { status: 404 }
    );
  }
  return NextResponse.json({ perfil });
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para editar o perfil." },
        { status: 401 }
      );
    }
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = perfilCompletoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const update: Record<string, unknown> = {
      nome: parsed.data.nome.trim(),
    };

    if (parsed.data.redes) {
      const redes = prepararRedes(parsed.data.redes);
      if ("erro" in redes) {
        return NextResponse.json({ erro: redes.erro }, { status: 400 });
      }
      update.redes = redes.redes;
    }
    if (parsed.data.top_bandas) {
      update.top_bandas = limparTopLista(parsed.data.top_bandas);
    }
    if (parsed.data.top_albuns) {
      update.top_albuns = limparTopLista(parsed.data.top_albuns);
    }
    if (parsed.data.top_musicas) {
      update.top_musicas = limparTopLista(parsed.data.top_musicas);
    }
    if (parsed.data.foto !== undefined) {
      const foto = fotoValida(parsed.data.foto);
      if (foto === false) {
        return NextResponse.json(
          { erro: "Foto inválida. Use JPEG, PNG ou WebP." },
          { status: 400 }
        );
      }
      update.foto_url = foto;
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("padrinhos")
      .update(update)
      .eq("id", session.sub)
      .eq("ativo", true)
      .select("id, nome, telefone")
      .maybeSingle();

    if (error) {
      console.error(error);
      if (colunaPerfilAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-padrinhos-perfil.sql no banco para salvar o perfil.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { erro: "Não foi possível salvar o perfil." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Conta não encontrada ou desativada." },
        { status: 404 }
      );
    }

    const token = await criarToken({
      sub: data.id,
      nome: data.nome,
      telefone: data.telefone,
      jti: session.jti,
    });

    revalidatePath("/");
    revalidatePath("/padrinhos");
    revalidatePath("/perfil");
    revalidatePath(`/padrinho/${data.id}`);

    const perfil = await carregarPerfilEditavel(data.id);
    const res = NextResponse.json({ ok: true, perfil });
    setSessionCookie(res, token);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao salvar perfil." },
      { status: 500 }
    );
  }
}
