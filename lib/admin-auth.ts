import { verificarAdmin, getSession, adminStepupValido } from "@/lib/auth";
import { secretsIguais } from "@/lib/timing-safe";
import {
  normalizarPapel,
  type PapelPadrinho,
} from "@/lib/padrinhos-perfil-shared";
import { getSupabase } from "@/lib/supabase";

export type { PapelPadrinho };
export { normalizarPapel };
/** dono = senha ADMIN_SECRET; admin/editor = papel do padrinho logado. */
export type NivelAcesso = "dono" | PapelPadrinho;

/** Aceita Bearer / x-admin-secret ou senha no body/query. Só o admin principal. */
export function adminAutorizado(
  req: Request,
  senha?: string | null
): boolean {
  if (verificarAdmin(req)) return true;
  return (
    !!senha &&
    !!process.env.ADMIN_SECRET &&
    secretsIguais(senha, process.env.ADMIN_SECRET)
  );
}

export function colunaPapelAusente(
  err: { message?: string; code?: string } | null | undefined
): boolean {
  const mensagem = err?.message ?? "";
  if (err?.code === "42703" || err?.code === "PGRST204") {
    return /papel|'admin'|"admin"|column .*admin/i.test(mensagem);
  }
  return /padrinhos\.papel|column .*papel.* does not exist|papel does not exist|could not find the 'papel' column|padrinhos\.admin|column .*admin.* does not exist|admin does not exist|could not find the 'admin' column/i.test(
    mensagem
  );
}

/** @deprecated use colunaPapelAusente */
export const colunaAdminAusente = colunaPapelAusente;

export async function papelDoPadrinho(
  id: string
): Promise<PapelPadrinho | null> {
  const supabase = getSupabase();
  const comPapel = await supabase
    .from("padrinhos")
    .select("papel, ativo")
    .eq("id", id)
    .maybeSingle();

  if (!comPapel.error) {
    if (!comPapel.data?.ativo) return null;
    return normalizarPapel(comPapel.data.papel);
  }

  if (!colunaPapelAusente(comPapel.error)) {
    console.error(comPapel.error);
    return null;
  }

  // Compat: coluna booleana admin antiga = editor.
  const legado = await supabase
    .from("padrinhos")
    .select("admin, ativo")
    .eq("id", id)
    .maybeSingle();

  if (legado.error) {
    if (!colunaPapelAusente(legado.error)) console.error(legado.error);
    return null;
  }

  if (!legado.data?.ativo) return null;
  return legado.data.admin ? "editor" : null;
}

export async function padrinhoEhAdmin(id: string): Promise<boolean> {
  return (await papelDoPadrinho(id)) != null;
}

/** Nível efetivo da requisição (senha dono ou sessão com papel). */
export async function nivelAcesso(
  req: Request,
  senha?: string | null
): Promise<NivelAcesso | null> {
  if (adminAutorizado(req, senha)) return "dono";
  const session = await getSession();
  if (!session) return null;
  const papel = await papelDoPadrinho(session.sub);
  if (!papel) return null;
  // Staff: sessão sozinha não basta — senha + TOTP no step-up.
  if (!(await adminStepupValido(session.sub))) return null;
  return papel;
}

/** @deprecated use nivelAcesso */
export async function nivelAdmin(
  req: Request,
  senha?: string | null
): Promise<NivelAcesso | null> {
  return nivelAcesso(req, senha);
}

export function podeEditarAlbuns(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin" || nivel === "editor";
}

export function podeCriarAlbuns(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin";
}

export function podeSync(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin";
}

export function podeGerirPadrinhos(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin";
}

export function podeDefinirPapel(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin";
}

/** Só o master (senha /admin) vê o log de ações. */
export function podeVerLog(nivel: NivelAcesso | null): boolean {
  return nivel === "dono";
}

/**
 * Só o master (senha /admin) pode rebaixar ou remover outro admin.
 * Editors e admins comuns podem alterar quem não é admin.
 */
export function podeAlterarAdminAlvo(
  nivel: NivelAcesso | null,
  papelAtual: PapelPadrinho | null
): boolean {
  if (papelAtual !== "admin") return podeDefinirPapel(nivel);
  return nivel === "dono";
}

export function podeRemoverPadrinhoAlvo(
  nivel: NivelAcesso | null,
  papelAtual: PapelPadrinho | null
): boolean {
  if (papelAtual === "admin") return nivel === "dono";
  return podeGerirPadrinhos(nivel);
}

export function podeEditarBatalhas(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin" || nivel === "editor";
}

export function podeAvancarBatalhas(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin" || nivel === "editor";
}

export function podeExcluirBatalhas(nivel: NivelAcesso | null): boolean {
  return nivel === "dono" || nivel === "admin";
}

export async function adminConteudoAutorizado(
  req: Request,
  senha?: string | null
): Promise<boolean> {
  return podeEditarAlbuns(await nivelAcesso(req, senha));
}

export async function adminGestaoAutorizado(
  req: Request,
  senha?: string | null
): Promise<boolean> {
  return podeGerirPadrinhos(await nivelAcesso(req, senha));
}
