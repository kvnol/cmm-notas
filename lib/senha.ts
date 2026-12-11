import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from "crypto";
import { promisify } from "util";

const scrypt = promisify(scryptCb);

export const SENHA_MIN = 8;
export const SENHA_MAX = 72;

export function senhaValida(senha: string): boolean {
  return senha.length >= SENHA_MIN && senha.length <= SENHA_MAX;
}

export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(senha, salt, 64)) as Buffer;
  return `scrypt$${salt}$${hash.toString("hex")}`;
}

export async function senhaConfere(
  senha: string,
  armazenada: string | null | undefined
): Promise<boolean> {
  if (!armazenada) return false;
  const [algo, salt, hex] = armazenada.split("$");
  if (algo !== "scrypt" || !salt || !hex) return false;
  const hash = (await scrypt(senha, salt, 64)) as Buffer;
  const esperado = Buffer.from(hex, "hex");
  if (hash.length !== esperado.length) return false;
  return timingSafeEqual(hash, esperado);
}

export function normalizarEmail(valor: string): string | null {
  const email = valor.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
