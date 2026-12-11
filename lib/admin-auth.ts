import { verificarAdmin, getSession } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export type NivelAdmin = "dono" | "padrinho";

/** Aceita Bearer / x-admin-secret ou senha no body/query. Só o admin principal. */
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

export function colunaAdminAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42703" || err?.code === "PGRST204") {
    return /admin/i.test(mensagem);
  }
  return /padrinhos\.admin|column .*admin.* does not exist|admin does not exist|could not find the 'admin' column/i.test(
    mensagem
  );
}

export async function padrinhoEhAdmin(id: string): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from("padrinhos")
    .select("admin, ativo")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (!colunaAdminAusente(error)) console.error(error);
    return false;
  }

  return Boolean(data?.ativo && data.admin);
}

/** Admin principal ou padrinho marcado como admin. */
export async function nivelAdmin(
  req: Request,
  senha?: string | null
): Promise<NivelAdmin | null> {
  if (adminAutorizado(req, senha)) return "dono";
  const session = await getSession();
  if (!session) return null;
  return (await padrinhoEhAdmin(session.sub)) ? "padrinho" : null;
}

export async function adminConteudoAutorizado(
  req: Request,
  senha?: string | null
): Promise<boolean> {
  return (await nivelAdmin(req, senha)) != null;
}
