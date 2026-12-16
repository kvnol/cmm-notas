import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { albunsQuerySchema } from "@/lib/validators";
import type { AlbumStats } from "@/lib/types";
import {
  anexarMeusVotos,
  CACHE_CONTROL_PERSONALIZADO,
  mapaNotasPessoais,
} from "@/lib/votos";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    if (!supabaseConfigured()) {
      return NextResponse.json({
        albuns: [],
        pagina: 1,
        por_pagina: 20,
        total: 0,
        tem_mais: false,
        aviso:
          "Supabase não configurado. Preencha .env.local e rode o schema SQL.",
      });
    }

    const { searchParams } = new URL(req.url);
    const parsed = albunsQuerySchema.safeParse({
      busca: searchParams.get("busca") ?? "",
      banda: searchParams.get("banda") ?? "",
      genero: searchParams.get("genero") ?? "",
      ano: searchParams.get("ano") ?? undefined,
      ordem: searchParams.get("ordem") ?? "recentes",
      pagina: searchParams.get("pagina") ?? "1",
      por_pagina: searchParams.get("por_pagina") ?? "20",
      nota_min: searchParams.get("nota_min") ?? undefined,
      nota_max: searchParams.get("nota_max") ?? undefined,
      filtro_nota: searchParams.get("filtro_nota") ?? "podcast",
      sem_nota: searchParams.get("sem_nota") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message ?? "Parâmetros inválidos." },
        { status: 400 }
      );
    }

    const {
      busca,
      banda,
      genero,
      ano,
      ordem,
      pagina,
      por_pagina,
      nota_min,
      nota_max,
      filtro_nota,
      sem_nota,
    } = parsed.data;
    const from = (pagina - 1) * por_pagina;
    const to = from + por_pagina - 1;

    const supabase = getSupabase();
    const session = await getSession();

    let query = supabase
      .from("albuns_com_stats")
      .select("*", { count: "exact" })
      .eq("ativo", true);

    if (sem_nota) {
      if (!session) {
        return NextResponse.json({
          albuns: [],
          pagina,
          por_pagina,
          total: 0,
          tem_mais: false,
          aviso: "Faça login para filtrar álbuns sem a sua nota.",
        });
      }
      const { data: votos } = await supabase
        .from("votos")
        .select("album_id")
        .eq("padrinho_id", session.sub);
      const votados = (votos ?? []).map((v) => v.album_id as string);
      if (votados.length) {
        query = query.not("id", "in", `(${votados.join(",")})`);
      }
    }

    if (busca.trim()) {
      const termo = busca.trim().replace(/[%_,]/g, " ").trim();
      if (termo) {
        query = query.or(`banda.ilike.%${termo}%,album.ilike.%${termo}%`);
      }
    }

    if (banda.trim()) {
      // Parcial na coluna banda (ex.: "iron" → Iron Maiden)
      const termo = banda.trim().replace(/[%_]/g, " ").trim();
      if (termo) query = query.ilike("banda", `%${termo}%`);
    }

    if (genero.trim()) {
      const termo = genero.trim();
      // Array contains + fallback na coluna legada `genero`
      const legado = termo.replace(/[%_,]/g, " ");
      query = query.or(
        `generos.cs.{"${termo.replace(/"/g, "")}"},genero.ilike.%${legado}%`
      );
    }

    if (ano != null) {
      query = query.eq("ano", ano);
    }

    const campoNota =
      filtro_nota === "padrinhos" ? "media_padrinhos" : "nota_podcast";
    if (nota_min != null) query = query.gte(campoNota, nota_min);
    if (nota_max != null) query = query.lte(campoNota, nota_max);

    switch (ordem) {
      case "podcast":
        query = query
          .order("nota_podcast", { ascending: false })
          .order("episodio", { ascending: false });
        break;
      case "padrinhos":
        query = query
          .order("media_padrinhos", { ascending: false, nullsFirst: false })
          .order("qtd_votos", { ascending: false });
        break;
      case "votos":
        query = query
          .order("qtd_votos", { ascending: false })
          .order("media_padrinhos", { ascending: false, nullsFirst: false })
          .order("episodio", { ascending: false, nullsFirst: false });
        break;
      case "comentarios":
        query = query
          .order("qtd_comentarios", { ascending: false })
          .order("episodio", { ascending: false, nullsFirst: false });
        break;
      case "az":
        query = query.order("banda", { ascending: true }).order("album", {
          ascending: true,
        });
        break;
      default:
        query = query
          .order("episodio", { ascending: false, nullsFirst: false })
          .order("criado_em", { ascending: false });
    }

    // Desempate estável: empates sem id fazem o range repetir itens entre páginas.
    query = query.order("id", { ascending: true }).range(from, to);

    const { data, error, count } = await query;
    if (error) {
      console.error(error);
      return NextResponse.json(
        { erro: "Erro ao listar álbuns." },
        { status: 500 }
      );
    }

    let albuns = (data ?? []) as AlbumStats[];
    let mapa: Map<string, number> | null = null;

    if (session && albuns.length) {
      const ids = albuns.map((a) => a.id);
      const { data: votos } = await supabase
        .from("votos")
        .select("album_id, nota")
        .eq("padrinho_id", session.sub)
        .in("album_id", ids);
      mapa = mapaNotasPessoais(votos ?? []);
    }

    // Sempre define meu_voto (null se anônimo) — nunca herda de cache/view.
    albuns = anexarMeusVotos(albuns, mapa);

    return NextResponse.json(
      {
        albuns,
        pagina,
        por_pagina,
        total: count ?? 0,
        tem_mais: (count ?? 0) > to + 1,
      },
      {
        headers: {
          // Lista inclui meu_voto por sessão — sem CDN/SW compartilhado.
          "Cache-Control": CACHE_CONTROL_PERSONALIZADO,
        },
      }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro interno ao listar álbuns." },
      { status: 500 }
    );
  }
}
