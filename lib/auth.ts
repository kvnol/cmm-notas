import { randomUUID } from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const SESSION_COOKIE = "cmm_session";
const SESSION_DAYS = 90;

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
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verificarToken(token);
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
}

export function verificarAdmin(req: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ") && auth.slice(7) === secret) return true;

  const header = req.headers.get("x-admin-secret");
  if (header === secret) return true;

  return false;
}

export function verificarCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}
