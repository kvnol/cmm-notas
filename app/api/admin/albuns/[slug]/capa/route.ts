import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import { colunaEdicaoAusente } from "@/lib/albuns-admin";
import { getSupabase } from "@/lib/supabase";
import { capaSchema } from "@/lib/validators";

export async function PATCH(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    const body = await req.json();

    if (!(await adminConteudoAutorizado(req, body?.senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const parsed = capaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "URL inválida." },
        { status: 400 }
      );
    }

    const capaUrl = parsed.data.capa_url;
    const supabase = getSupabase();
    const alteracao = {
      capa_url: capaUrl,
      capa_fonte: capaUrl ? "manual" : null,
      // Capa editada no admin fica preservada; o sync não preenche de novo.
      capa_tentada_em: capaUrl ? new Date().toISOString() : null,
      editado_admin: true,
    };
    let { data, error } = await supabase
      .from("albuns")
      .update(alteracao)
      .eq("slug", params.slug)
      .select("slug, capa_url, capa_fonte")
      .maybeSingle();

    if (error && colunaEdicaoAusente(error)) {
      const { editado_admin: _editado, ...semMarca } = alteracao;
      ({ data, error } = await supabase
        .from("albuns")
        .update(semMarca)
        .eq("slug", params.slug)
        .select("slug, capa_url, capa_fonte")
        .maybeSingle());
    }

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao atualizar capa." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    revalidatePath("/");
    revalidatePath(`/album/${params.slug}`);
    revalidatePath("/admin");
    invalidarRanking();

    return NextResponse.json({ ok: true, album: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao atualizar capa." },
      { status: 500 }
    );
  }
}
