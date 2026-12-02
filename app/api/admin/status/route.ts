import { NextResponse } from "next/server";
import { verificarAdmin } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  try {
    const senha = new URL(req.url).searchParams.get("senha");
    const okHeader = verificarAdmin(req);
    const okSenha =
      !!senha &&
      !!process.env.ADMIN_SECRET &&
      senha === process.env.ADMIN_SECRET;

    if (!okHeader && !okSenha) {
      return NextResponse.json(
        { erro: "Não autorizado." },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const supabase = getSupabase();

    const [{ data: ultimo }, semCapaRes, totalSemCapaRes] = await Promise.all([
      supabase
        .from("sync_log")
        .select("*")
        .order("executado_em", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("albuns")
        .select("slug, banda, album, episodio")
        .eq("ativo", true)
        .is("capa_url", null)
        .order("episodio", { ascending: false })
        .limit(100),
      supabase
        .from("albuns")
        .select("id", { count: "exact", head: true })
        .eq("ativo", true)
        .is("capa_url", null),
    ]);

    return NextResponse.json(
      {
        ultimo_sync: ultimo,
        sem_capa: semCapaRes.data ?? [],
        sem_capa_total: totalSemCapaRes.count ?? 0,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Erro ao carregar status admin." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
