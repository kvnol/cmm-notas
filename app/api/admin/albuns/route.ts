import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import {
  adminConteudoAutorizado,
  nivelAcesso,
  podeCriarAlbuns,
} from "@/lib/admin-auth";
import {
  colunaEdicaoAusente,
  lerGeneros,
  normalizarSlugAlbum,
  slugDisponivel,
} from "@/lib/albuns-admin";
import { notificarNovosAlbuns } from "@/lib/notificacoes";
import { gerarSlug } from "@/lib/slug";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { albumAdminCreateSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

const CAMPOS =
  "slug, banda, album, episodio, nota_podcast, capa_url, capa_fonte, ano, genero, generos, deezer_album_id, ativo";

/** Busca álbuns para edição no admin, inclusive os inativos. */
export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(req.url);
    const senha = searchParams.get("senha");
    if (!(await adminConteudoAutorizado(req, senha))) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    const busca = (searchParams.get("busca") ?? "").trim();
    const pageRaw = Number(searchParams.get("page") ?? "1");
    const pageSizeRaw = Number(searchParams.get("pageSize") ?? "50");
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const pageSize = Math.min(
      100,
      Math.max(
        10,
        Number.isFinite(pageSizeRaw) && pageSizeRaw > 0
          ? Math.floor(pageSizeRaw)
          : 50
      )
    );
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const ordemRaw = (searchParams.get("ordem") ?? "episodio").trim();
    const dirRaw = (searchParams.get("dir") ?? "desc").trim().toLowerCase();
    const colunasOrdem = new Set([
      "episodio",
      "titulo",
      "banda",
      "album",
      "nota_podcast",
      "ano",
      "ativo",
      "slug",
      "capa_url",
      "capa_fonte",
      "genero",
      "generos",
      "deezer_album_id",
    ]);
    const ordem = colunasOrdem.has(ordemRaw) ? ordemRaw : "episodio";
    const ascending = dirRaw === "asc";
    const ordemDb =
      ordem === "titulo" ? "banda" : ordem === "generos" ? "genero" : ordem;

    const supabase = getSupabase();
    let query = supabase
      .from("albuns")
      .select(CAMPOS, { count: "exact" })
      .order(ordemDb, { ascending, nullsFirst: false });

    if (ordem === "titulo") {
      query = query.order("album", { ascending, nullsFirst: false });
    } else if (ordemDb !== "banda") {
      query = query.order("banda", { ascending: true });
    }

    query = query.range(from, to);

    if (busca.length >= 1) {
      const termo = busca.replace(/[%_,()]/g, " ");
      const filtros = [
        `banda.ilike.%${termo}%`,
        `album.ilike.%${termo}%`,
        `slug.ilike.%${termo}%`,
      ];
      if (/^\d+$/.test(busca)) {
        filtros.push(`episodio.eq.${Number(busca)}`);
      }
      query = query.or(filtros.join(","));
    }

    const { data, error, count } = await query;

    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao buscar álbuns." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      albuns: data ?? [],
      total: count ?? 0,
      page,
      pageSize,
      ordem,
      dir: ascending ? "asc" : "desc",
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao buscar álbuns." },
      { status: 500 }
    );
  }
}

async function slugsExistentes(
  supabase: ReturnType<typeof getSupabase>
): Promise<Set<string>> {
  const usados = new Set<string>();
  for (let inicio = 0; ; inicio += 1000) {
    const { data, error } = await supabase
      .from("albuns")
      .select("slug")
      .range(inicio, inicio + 999);
    if (error) throw error;
    for (const row of data ?? []) usados.add(row.slug);
    if (!data || data.length < 1000) break;
  }
  return usados;
}

/** Cadastra um álbum pelo admin. A planilha não sobrescreve esse registro. */
export async function POST(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json(
        { erro: "Supabase não configurado." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const nivel = await nivelAcesso(req, body?.senha);
    if (!podeCriarAlbuns(nivel)) {
      return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
    }

    if (typeof body?.capa_url === "string") {
      body.capa_url = body.capa_url.trim();
    }

    const parsed = albumAdminCreateSchema.safeParse(body);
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
    const banda = parsed.data.banda;
    const albumNome = parsed.data.album;

    const { data: mesmoNome, error: erroNome } = await supabase
      .from("albuns")
      .select("slug")
      .ilike("banda", banda)
      .ilike("album", albumNome)
      .limit(1);
    if (erroNome) {
      console.error(erroNome);
      return NextResponse.json(
        { erro: "Erro ao verificar álbum existente." },
        { status: 500 }
      );
    }
    if (mesmoNome?.length) {
      return NextResponse.json(
        { erro: "Este álbum já está cadastrado." },
        { status: 409 }
      );
    }

    const deezerId = parsed.data.deezer_album_id ?? null;
    if (deezerId != null) {
      const { data: mesmoDeezer, error: erroDeezer } = await supabase
        .from("albuns")
        .select("slug")
        .eq("deezer_album_id", deezerId)
        .limit(1);
      if (erroDeezer) {
        console.error(erroDeezer);
        return NextResponse.json(
          { erro: "Erro ao verificar álbum existente." },
          { status: 500 }
        );
      }
      if (mesmoDeezer?.length) {
        return NextResponse.json(
          { erro: "Já existe um álbum com este ID do Deezer." },
          { status: 409 }
        );
      }
    }

    const usados = await slugsExistentes(supabase);
    const slugInformado = parsed.data.slug?.trim() ?? "";
    const slug = slugInformado
      ? normalizarSlugAlbum(slugInformado)
      : slugDisponivel(
          gerarSlug(banda, albumNome),
          usados,
          parsed.data.episodio ?? null
        );

    if (slugInformado && usados.has(slug)) {
      return NextResponse.json(
        { erro: "Este slug já está em uso." },
        { status: 409 }
      );
    }

    const capaUrl = parsed.data.capa_url ?? null;
    const registro: Record<string, unknown> = {
      slug,
      episodio: parsed.data.episodio ?? null,
      banda,
      album: albumNome,
      nota_podcast: parsed.data.nota_podcast,
      capa_url: capaUrl,
      capa_fonte: capaUrl
        ? capaUrl.includes("dzcdn.net")
          ? "deezer"
          : "manual"
        : null,
      capa_tentada_em: capaUrl ? new Date().toISOString() : null,
      ano: parsed.data.ano ?? null,
      generos,
      genero: generos[0] ?? null,
      deezer_album_id: deezerId,
      ativo: parsed.data.ativo ?? true,
      editado_admin: true,
    };

    let { data, error } = await supabase
      .from("albuns")
      .insert(registro)
      .select(CAMPOS)
      .maybeSingle();

    if (error && colunaEdicaoAusente(error)) {
      delete registro.editado_admin;
      ({ data, error } = await supabase
        .from("albuns")
        .insert(registro)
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
        { erro: "Erro ao cadastrar álbum." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    invalidarRanking();
    revalidatePath("/admin");
    if (data?.slug) revalidatePath(`/album/${data.slug}`);

    if (data?.slug) {
      await notificarNovosAlbuns([
        { slug: data.slug, banda: data.banda, album: data.album },
      ]);
    }

    return NextResponse.json({ ok: true, album: data });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao cadastrar álbum." },
      { status: 500 }
    );
  }
}
