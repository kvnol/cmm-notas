import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { logAcao, resolverAtor } from "@/lib/acao-log";
import { adminConteudoAutorizado } from "@/lib/admin-auth";
import {
  colunaEdicaoAusente,
  lerGeneros,
  normalizarSlugAlbum,
} from "@/lib/albuns-admin";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { albumAdminSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const CAMPOS =
  "id, slug, banda, album, episodio, nota_podcast, capa_url, capa_fonte, ano, genero, generos, deezer_album_id, ativo";

function revalidarAlbum(slugAnterior: string, slugNovo: string) {
  revalidatePath("/");
  invalidarRanking();
  revalidatePath("/admin");
  revalidatePath(`/album/${slugAnterior}`);
  if (slugNovo !== slugAnterior) revalidatePath(`/album/${slugNovo}`);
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

    const { data, error } = await getSupabase()
      .from("albuns")
      .select(CAMPOS)
      .eq("slug", params.slug)
      .maybeSingle();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao carregar álbum." },
        { status: 500 }
      );
    }
    if (!data) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const { id: _id, ...album } = data;
    return NextResponse.json({ album });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao carregar álbum." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, props: { params: Promise<{ slug: string }> }) {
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

    if (typeof body?.capa_url === "string") {
      body.capa_url = body.capa_url.trim();
    }

    const parsed = albumAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const generos = lerGeneros(parsed.data.generos ?? []);
    if (!generos) {
      return NextResponse.json(
        { erro: "Gêneros inválidos." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: atual, error: erroAtual } = await supabase
      .from("albuns")
      .select(CAMPOS)
      .eq("slug", params.slug)
      .maybeSingle();

    if (erroAtual) {
      console.error(erroAtual);
      return NextResponse.json(
        { erro: "Erro ao carregar álbum." },
        { status: 500 }
      );
    }
    if (!atual) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const slug =
      parsed.data.slug === atual.slug
        ? atual.slug
        : normalizarSlugAlbum(parsed.data.slug);

    if (slug !== atual.slug) {
      const { data: conflito, error: erroConflito } = await supabase
        .from("albuns")
        .select("id")
        .eq("slug", slug)
        .neq("id", atual.id)
        .maybeSingle();
      if (erroConflito) {
        console.error(erroConflito);
        return NextResponse.json(
          { erro: "Erro ao validar o slug." },
          { status: 500 }
        );
      }
      if (conflito) {
        return NextResponse.json(
          { erro: "Este slug já está em uso." },
          { status: 409 }
        );
      }
    }

    const capaUrl = parsed.data.capa_url ?? null;
    const capaMudou = (atual.capa_url ?? null) !== capaUrl;
    const patch: Record<string, unknown> = {
      slug,
      episodio: parsed.data.episodio ?? null,
      banda: parsed.data.banda,
      album: parsed.data.album,
      nota_podcast: parsed.data.nota_podcast,
      capa_url: capaUrl,
      ano: parsed.data.ano ?? null,
      generos,
      genero: generos[0] ?? null,
      deezer_album_id: parsed.data.deezer_album_id ?? null,
      ativo: parsed.data.ativo ?? atual.ativo,
      editado_admin: true,
    };

    if (capaMudou) {
      patch.capa_fonte = capaUrl ? "manual" : null;
      patch.capa_tentada_em = capaUrl ? new Date().toISOString() : null;
    }

    let { data, error } = await supabase
      .from("albuns")
      .update(patch)
      .eq("id", atual.id)
      .select(CAMPOS)
      .maybeSingle();

    if (error && colunaEdicaoAusente(error)) {
      delete patch.editado_admin;
      ({ data, error } = await supabase
        .from("albuns")
        .update(patch)
        .eq("id", atual.id)
        .select(CAMPOS)
        .maybeSingle());
    }

    if (error?.code === "23505") {
      return NextResponse.json(
        { erro: "Este slug já está em uso." },
        { status: 409 }
      );
    }

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao salvar álbum." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    revalidarAlbum(params.slug, data.slug);
    const ator = await resolverAtor(req, body?.senha);
    logAcao({
      categoria: "admin",
      acao: "admin.album_atualizar",
      resultado: "sucesso",
      detalhe: "Álbum atualizado no admin",
      ator: { tipo: ator.tipo, id: ator.id, nome: ator.nome },
      alvo: {
        tipo: "album",
        id: data.id,
        rotulo: `${data.banda} — ${data.album}`,
      },
      meta: { slug: data.slug },
    });
    const { id: _id, ...album } = data;
    return NextResponse.json({ ok: true, album });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao salvar álbum." },
      { status: 500 }
    );
  }
}
