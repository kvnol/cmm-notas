import { revalidatePath } from "next/cache";
import { invalidarRanking } from "@/lib/ranking-cache";
import { NextResponse } from "next/server";
import { logAcao } from "@/lib/acao-log";
import {
  criarToken,
  getSession,
  setSessionCookie,
} from "@/lib/auth";
import {
  carregarPerfilEditavel,
  colunaNicknameAusente,
  colunaPerfilAusente,
  fotoValida,
  limparTopLista,
  nicknameValido,
  normalizarNickname,
  prepararRedes,
} from "@/lib/padrinhos-perfil";
import { notificarEngajamentoTops } from "@/lib/notificacoes-engajamento";
import { notificarSeguidores, textoSeguindoTops } from "@/lib/seguir";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { perfilCompletoSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { erro: "Faça login para ver o perfil." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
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
  return NextResponse.json(
    { perfil },
    { headers: { "Cache-Control": "private, no-store" } }
  );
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
    if (parsed.data.nickname !== undefined) {
      const bruto = parsed.data.nickname?.trim() ?? "";
      if (!bruto) {
        update.nickname = null;
      } else {
        const nickname = normalizarNickname(bruto);
        if (!nicknameValido(nickname)) {
          return NextResponse.json(
            {
              erro: "Use de 3 a 30 caracteres: letras, números, hífen ou underline.",
            },
            { status: 400 }
          );
        }
        const supabaseNick = getSupabase();
        const { data: ocupado, error: erroNick } = await supabaseNick
          .from("padrinhos")
          .select("id")
          .eq("nickname", nickname)
          .neq("id", session.sub)
          .maybeSingle();
        if (erroNick) {
          console.error(erroNick);
          if (colunaNicknameAusente(erroNick)) {
            return NextResponse.json(
              {
                erro: "Rode supabase/migrate-padrinhos-nickname.sql no banco para salvar o nickname.",
              },
              { status: 503 }
            );
          }
          return NextResponse.json(
            { erro: "Não foi possível validar o nickname." },
            { status: 500 }
          );
        }
        if (ocupado) {
          return NextResponse.json(
            { erro: "Este nickname já está em uso." },
            { status: 409 }
          );
        }
        update.nickname = nickname;
      }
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
    const topsMudaram = !!(
      update.top_bandas ||
      update.top_albuns ||
      update.top_musicas
    );
    let topsAntes = {
      top_bandas: [] as string[],
      top_albuns: [] as string[],
      top_musicas: [] as string[],
    };
    if (topsMudaram) {
      const atual = await supabase
        .from("padrinhos")
        .select("top_bandas, top_albuns, top_musicas")
        .eq("id", session.sub)
        .maybeSingle();
      topsAntes = {
        top_bandas: limparTopLista(atual.data?.top_bandas),
        top_albuns: limparTopLista(atual.data?.top_albuns),
        top_musicas: limparTopLista(atual.data?.top_musicas),
      };
    }

    let { data, error } = await supabase
      .from("padrinhos")
      .update(update)
      .eq("id", session.sub)
      .eq("ativo", true)
      .select("id, nome, telefone")
      .maybeSingle();

    if (
      error &&
      colunaNicknameAusente(error) &&
      (update.nickname === null || update.nickname === undefined)
    ) {
      delete update.nickname;
      const retry = await supabase
        .from("padrinhos")
        .update(update)
        .eq("id", session.sub)
        .eq("ativo", true)
        .select("id, nome, telefone")
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error(error);
      if (colunaNicknameAusente(error)) {
        return NextResponse.json(
          {
            erro: "Rode supabase/migrate-padrinhos-nickname.sql no banco para salvar o nickname.",
          },
          { status: 503 }
        );
      }
      if (error.code === "23505") {
        return NextResponse.json(
          { erro: "Este nickname já está em uso." },
          { status: 409 }
        );
      }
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
    invalidarRanking();
    revalidatePath(`/padrinho/${data.id}`);

    const perfil = await carregarPerfilEditavel(data.id);
    if (perfil?.nickname) revalidatePath(`/padrinho/${perfil.nickname}`);

    logAcao({
      categoria: "perfil",
      acao: "perfil.atualizar",
      resultado: "sucesso",
      detalhe: "Perfil atualizado",
      ator: { tipo: "padrinho", id: session.sub, nome: session.nome },
      meta: {
        nickname: !!update.nickname,
        foto: update.foto_url !== undefined,
        tops: topsMudaram,
      },
    });

    if (topsMudaram) {
      const depois = {
        top_bandas: Array.isArray(update.top_bandas)
          ? (update.top_bandas as string[])
          : topsAntes.top_bandas,
        top_albuns: Array.isArray(update.top_albuns)
          ? (update.top_albuns as string[])
          : topsAntes.top_albuns,
        top_musicas: Array.isArray(update.top_musicas)
          ? (update.top_musicas as string[])
          : topsAntes.top_musicas,
      };
      const mudouDeVerdade =
        JSON.stringify(topsAntes) !== JSON.stringify(depois);
      if (mudouDeVerdade) {
        await notificarSeguidores({
          seguidoId: session.sub,
          atorNome: data.nome,
          acao: "tops",
          texto: textoSeguindoTops(data.nome),
          href: `/padrinho/${perfil?.nickname || data.id}`,
          recursoId: `tops:${data.id}`,
        });
      }
      await notificarEngajamentoTops({
        autorId: session.sub,
        autorNome: data.nome,
        antes: topsAntes,
        depois,
      });
    }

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
