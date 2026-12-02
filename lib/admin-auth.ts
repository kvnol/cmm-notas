import { verificarAdmin } from "@/lib/auth";

/** Aceita Bearer / x-admin-secret ou senha no body/query. */
export function adminAutorizado(
  req: Request,
  senha?: string | null
): boolean {
  if (verificarAdmin(req)) return true;
  return (
    !!senha &&
    !!process.env.ADMIN_SECRET &&
    senha === process.env.ADMIN_SECRET
  );
}
