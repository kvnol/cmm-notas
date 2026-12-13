import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { montarUpsertVoto } from "@/lib/votos";
import { notaSchema } from "@/lib/validators";

async function getAlbumId(slug: string) {
  const supabase = getSupabase();
  const { data } = await supabase
    .from("albuns")
    .select("id")
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();
  return data?.id ?? null;
}

export async function PUT(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para votar." },
        { status: 401 }
      );
    }

    const body = await req.json();
    // aceita string "9,5" / "9.5"
    if (typeof body.nota === "string") {
      body.nota = Number(body.nota.replace(",", "."));
    }
    if (typeof body.nota === "number") {
      body.nota = Math.round(body.nota * 10) / 10;
    }

    const parsed = notaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Nota inválida." },
        { status: 400 }
      );
    }

    const albumId = await getAlbumId(params.slug);
    if (!albumId) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    const upsert = montarUpsertVoto({
      albumId,
      padrinhoId: session.sub,
      nota: parsed.data.nota,
    });
    const { data, error } = await supabase
      .from("votos")
      .upsert(upsert.row, { onConflict: upsert.onConflict })
      .select("nota")
      .single();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível salvar o voto." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    revalidatePath(`/album/${params.slug}`);
    revalidateTag("albuns");

    logAcao({
      categoria: "voto",
      acao: "voto.salvar",
      resultado: "sucesso",
      detalhe: `Nota ${Number(data.nota)}`,
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "album", rotulo: params.slug },
      meta: { nota: Number(data.nota) },
    });

    return NextResponse.json({ ok: true, nota: Number(data.nota) });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao salvar voto." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para remover o voto." },
        { status: 401 }
      );
    }

    const albumId = await getAlbumId(params.slug);
    if (!albumId) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("votos")
      .delete()
      .eq("album_id", albumId)
      .eq("padrinho_id", session.sub);

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível remover o voto." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    revalidatePath(`/album/${params.slug}`);
    revalidateTag("albuns");

    logAcao({
      categoria: "voto",
      acao: "voto.remover",
      resultado: "sucesso",
      detalhe: "Nota removida",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "album", rotulo: params.slug },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao remover voto." },
      { status: 500 }
    );
  }
}
