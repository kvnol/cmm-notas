import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import {
  carregarNotasCastersAlbum,
  salvarNotasCastersAlbum,
  type NotaCasterInput,
} from "@/lib/casters";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function albumPorSlug(slug: string) {
  const { data, error } = await getSupabase()
    .from("albuns")
    .select("id, slug")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const senha = new URL(req.url).searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const album = await albumPorSlug(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const notas = await carregarNotasCastersAlbum(album.id, {
      incluirPendentes: true,
    });
    return NextResponse.json({ notas });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao carregar notas de casters." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    if (!(await adminConteudoAutorizado(req, body?.senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const album = await albumPorSlug(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const lista = Array.isArray(body?.notas) ? body.notas : null;
    if (!lista) {
      return NextResponse.json(
        { erro: "Informe a lista de notas." },
        { status: 400 }
      );
    }

    const session = await getSession();
    const resultado = await salvarNotasCastersAlbum({
      albumId: album.id,
      notas: lista as NotaCasterInput[],
      confirmadoPor: session?.sub ?? null,
    });

    if (!resultado.ok) {
      return NextResponse.json({ erro: resultado.erro }, { status: 400 });
    }

    revalidatePath("/");
    invalidarRanking();
    revalidatePath(`/album/${album.slug}`);
    revalidatePath("/admin");

    const notas = await carregarNotasCastersAlbum(album.id, {
      incluirPendentes: true,
    });
    return NextResponse.json({
      ok: true,
      media: resultado.media,
      notas,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao salvar notas de casters." },
      { status: 500 }
    );
  }
}
