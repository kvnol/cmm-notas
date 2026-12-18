import { NextResponse } from "next/server";
import { listarIdsOnline } from "@/lib/presenca";
import { supabaseConfigured } from "@/lib/supabase";

export async function GET() {
  if (!supabaseConfigured()) {
    return NextResponse.json({ ids: [] as string[] });
  }
  try {
    const ids = await listarIdsOnline();
    return NextResponse.json(
      { ids },
      {
        headers: {
          "Cache-Control": "private, max-age=15",
        },
      }
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ids: [] as string[] }, { status: 500 });
  }
}
