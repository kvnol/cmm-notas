import { NextResponse } from "next/server";
import { papelDoPadrinho } from "@/lib/admin-auth";
import { adminStepupValido, getSession } from "@/lib/auth";
import { carregarStatusSeguranca } from "@/lib/seguranca";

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
  if (!papel) {
    return NextResponse.json(
      { admin: false, papel: null },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const stepup = await adminStepupValido(session.sub);
  const seg = await carregarStatusSeguranca(session.sub);
  return NextResponse.json(
    {
      admin: stepup,
      papel,
      precisa_stepup: !stepup,
      tem_senha: seg.tem_senha,
      totp_ativo: seg.totp_ativo,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
