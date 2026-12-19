import { randomUUID } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { secretsIguais } from "@/lib/timing-safe";

export const SESSION_COOKIE = "cmm_session";
export const ADMIN_STEPUP_COOKIE = "cmm_admin_stepup";
const SESSION_DAYS = 90;
const ADMIN_STEPUP_HOURS = 8;

export type SessionPayload = {
  sub: string; // padrinho id
  nome: string;
  telefone: string;
  /** ID da sessão JWT — comentários só são editáveis com o mesmo jti */
  jti: string;
};

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET deve ter pelo menos 16 caracteres.");
  }
  return new TextEncoder().encode(secret);
}

export async function criarToken(
  payload: Omit<SessionPayload, "jti"> & { jti?: string }
): Promise<string> {
  const jti = payload.jti ?? randomUUID();
  return new SignJWT({ nome: payload.nome, telefone: payload.telefone })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecret());
}

export async function verificarToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub || typeof payload.nome !== "string") return null;
    if (typeof payload.jti !== "string" || !payload.jti) return null;
    return {
      sub: payload.sub,
      nome: payload.nome,
      telefone: String(payload.telefone ?? ""),
      jti: payload.jti,
    };
  } catch {
    return null;
  }
}

export async function criarDesafioTotp(padrinhoId: string): Promise<string> {
  return new SignJWT({ proposito: "totp" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(padrinhoId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getSecret());
}

export async function lerDesafioTotp(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.proposito !== "totp" || typeof payload.sub !== "string") {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const payload = await verificarToken(token);
    if (!payload) return null;
    const ok = await sessaoAindaValida(payload.sub, payload.jti);
    return ok ? payload : null;
  } catch {
    return null;
  }
}

async function sessaoAindaValida(padrinhoId: string, jti: string): Promise<boolean> {
  try {
    const { getSupabase, supabaseConfigured } = await import("@/lib/supabase");
    if (!supabaseConfigured()) return true;
    const { data, error } = await getSupabase()
      .from("padrinhos")
      .select("sessao_jti, ativo")
      .eq("id", padrinhoId)
      .maybeSingle();
    if (error) {
      if (/sessao_jti/i.test(error.message ?? "")) return true;
      console.error(error);
      return true;
    }
    if (!data) return false;
    if (data.ativo === false) return false;
    if (data.sessao_jti == null || data.sessao_jti === "") return true;
    return data.sessao_jti === jti;
  } catch {
    return true;
  }
}

export async function criarTokenAdminStepup(padrinhoId: string): Promise<string> {
  return new SignJWT({ proposito: "admin_stepup" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(padrinhoId)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_STEPUP_HOURS}h`)
    .sign(getSecret());
}

export async function lerAdminStepup(
  token: string | undefined
): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.proposito !== "admin_stepup" || typeof payload.sub !== "string") {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

export async function adminStepupValido(padrinhoId: string): Promise<boolean> {
  try {
    const jar = await cookies();
    const sub = await lerAdminStepup(jar.get(ADMIN_STEPUP_COOKIE)?.value);
    return sub === padrinhoId;
  } catch {
    return false;
  }
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  clearAdminStepupCookie(res);
}

export function setAdminStepupCookie(res: NextResponse, token: string): void {
  res.cookies.set(ADMIN_STEPUP_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_STEPUP_HOURS * 60 * 60,
  });
}

export function clearAdminStepupCookie(res: NextResponse): void {
  res.cookies.set(ADMIN_STEPUP_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function verificarAdmin(req: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ") && secretsIguais(auth.slice(7), secret)) {
    return true;
  }

  const header = req.headers.get("x-admin-secret");
  if (secretsIguais(header, secret)) return true;

  return false;
}

export function verificarCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return false;
  return secretsIguais(auth.slice(7), secret);
}
