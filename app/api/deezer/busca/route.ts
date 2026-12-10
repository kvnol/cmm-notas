import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  ehTipoBuscaDeezer,
  sugestoesDeezer,
  urlBuscaDeezer,
} from "@/lib/deezer-busca";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { erro: "Faça login para buscar no Deezer." },
      { status: 401 }
    );
  }

  const url = new URL(req.url);
  const tipo = url.searchParams.get("tipo");
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);

  if (!ehTipoBuscaDeezer(tipo)) {
    return NextResponse.json({ erro: "Tipo de busca inválido." }, { status: 400 });
  }
  if (q.length < 2) {
    return NextResponse.json({ itens: [] });
  }

  try {
    const res = await fetch(urlBuscaDeezer(tipo, q), {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { erro: "O Deezer não respondeu agora." },
        { status: 502 }
      );
    }
    const payload = await res.json();
    if (payload && typeof payload === "object" && "error" in payload) {
      return NextResponse.json(
        { erro: "O Deezer não respondeu agora." },
        { status: 502 }
      );
    }
    return NextResponse.json({ itens: sugestoesDeezer(tipo, payload, q) });
  } catch {
    return NextResponse.json(
      { erro: "Não foi possível buscar no Deezer." },
      { status: 502 }
    );
  }
}
