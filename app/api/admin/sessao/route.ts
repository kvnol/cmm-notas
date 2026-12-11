import { NextResponse } from "next/server";
import { padrinhoEhAdmin } from "@/lib/admin-auth";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { admin: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const admin = await padrinhoEhAdmin(session.sub);
  return NextResponse.json(
    { admin },
    { headers: { "Cache-Control": "no-store" } }
  );
}
