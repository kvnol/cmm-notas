import { NextResponse } from "next/server";
import { papelDoPadrinho } from "@/lib/admin-auth";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { admin: false, papel: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const papel = await papelDoPadrinho(session.sub);
  return NextResponse.json(
    { admin: papel != null, papel },
    { headers: { "Cache-Control": "no-store" } }
  );
}
