import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";

function chave(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET deve ter pelo menos 16 caracteres.");
  }
  return createHash("sha256").update(secret).digest();
}

export function cifrarSegredo(texto: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chave(), iv);
  const enc = Buffer.concat([cipher.update(texto, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decifrarSegredo(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const partes = valor.split(".");
  if (partes.length !== 4 || partes[0] !== "v1") return null;
  try {
    const iv = Buffer.from(partes[1]!, "base64url");
    const tag = Buffer.from(partes[2]!, "base64url");
    const enc = Buffer.from(partes[3]!, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", chave(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString(
      "utf8"
    );
  } catch {
    return null;
  }
}
