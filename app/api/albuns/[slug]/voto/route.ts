import { revalidatePath, revalidateTag } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import { getSession } from "@/lib/auth";
import {
  criarNotificacao,
  hrefNotificacaoNotaMenor,
  idsComNotaMaior,
  textoNotaMenor,
} from "@/lib/notificacoes";
import { notificarRankingSeMudou } from "@/lib/notificacoes-engajamento";
import { notificarSeguidores, textoSeguindoNota } from "@/lib/seguir";
import { getSupabase } from "@/lib/supabase";
import {
  montarInsertVoto,
  validarAtribuicaoRecoCliente,
} from "@/lib/votos";
import { notaSchema } from "@/lib/validators";

async function getAlbum(slug: string) {
  const supabase = getSupabase();
  const { data } = await supabase
    .from("albuns")
    .select("id, album, banda, ano, genero, generos")
    .eq("slug", slug)
    .eq("ativo", true)
    .maybeSingle();
  return data;
}

export async function PUT(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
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

    const album = await getAlbum(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    // Atribuição opcional: malformada/fora da janela → ignora; nunca rejeita o voto.
    // Só na 1ª nota do álbum (editar depois preserva a marca existente).
    const atribuicao = validarAtribuicaoRecoCliente(body);

    const { data: existente } = await supabase
      .from("votos")
      .select("id")
      .eq("album_id", album.id)
      .eq("padrinho_id", session.sub)
      .maybeSingle();

    let data: { nota: number } | null = null;
    let error: { message: string } | null = null;

    if (existente) {
      const upd = await supabase
        .from("votos")
        .update({
          nota: parsed.data.nota,
          atualizado_em: new Date().toISOString(),
        })
        .eq("album_id", album.id)
        .eq("padrinho_id", session.sub)
        .select("nota")
        .single();
      data = upd.data;
      error = upd.error;
    } else {
      const ins = await supabase
        .from("votos")
        .insert(
          montarInsertVoto({
            albumId: album.id,
            padrinhoId: session.sub,
            nota: parsed.data.nota,
            atribuicao,
          })
        )
        .select("nota")
        .single();
      data = ins.data;
      error = ins.error;
    }

    if (error || !data) {
      console.error(error);
      return NextResponse.json(
        { erro: "Não foi possível salvar o voto." },
        { status: 500 }
      );
    }

    revalidatePath("/");
    revalidatePath(`/album/${params.slug}`);
    revalidateTag("albuns");
    invalidarRanking();

    logAcao({
      categoria: "voto",
      acao: "voto.salvar",
      resultado: "sucesso",
      detalhe: `Nota ${Number(data.nota)}`,
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      alvo: { tipo: "album", rotulo: params.slug },
      meta: { nota: Number(data.nota) },
    });

    const novaNota = Number(data.nota);
    const { data: outros } = await supabase
      .from("votos")
      .select("padrinho_id, nota")
      .eq("album_id", album.id)
      .gt("nota", novaNota)
      .neq("padrinho_id", session.sub)
      .limit(80);

    const destinatarios = idsComNotaMaior(
      outros ?? [],
      novaNota,
      session.sub
    );
    const hrefNotaMenor = hrefNotificacaoNotaMenor(params.slug, session.sub);
    const hrefAlbum = `/album/${params.slug}`;
    const texto = textoNotaMenor(session.nome, album.album);
    await Promise.all(
      destinatarios.map((destinatarioId) =>
        criarNotificacao({
          destinatarioId,
          atorId: session.sub,
          atorNome: session.nome,
          tipo: "voto_menor",
          texto,
          href: hrefNotaMenor,
          recursoId: album.id,
        })
      )
    );

    const generoLista = Array.isArray(album.generos)
      ? (album.generos as string[])
      : [];
    await notificarSeguidores({
      seguidoId: session.sub,
      atorNome: session.nome,
      acao: "notas",
      texto: textoSeguindoNota(
        session.nome,
        novaNota,
        `${album.banda} — ${album.album}`
      ),
      href: hrefAlbum,
      recursoId: `voto:${album.id}`,
    });

    await notificarRankingSeMudou({
      albumId: album.id,
      slug: params.slug,
      rotulo: `${album.banda} — ${album.album}`,
      ano: album.ano ?? null,
      genero: generoLista[0] ?? album.genero ?? null,
      autorId: session.sub,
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

export async function DELETE(_req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { erro: "Faça login para remover o voto." },
        { status: 401 }
      );
    }

    const album = await getAlbum(params.slug);
    if (!album) {
      return NextResponse.json(
        { erro: "Álbum não encontrado." },
        { status: 404 }
      );
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("votos")
      .delete()
      .eq("album_id", album.id)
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
    invalidarRanking();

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
