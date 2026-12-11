import { createHmac, randomBytes, timingSafeEqual } from "crypto";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIODO = 30;
const DIGITOS = 6;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALFABETO[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALFABETO[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const limpo = input
    .replace(/=+$/g, "")
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of limpo) {
    const idx = ALFABETO.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function gerarSegredoTotp(): string {
  return base32Encode(randomBytes(20));
}

function hotp(secret: Buffer, counter: number, digits = DIGITOS): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", secret).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(code % 10 ** digits).padStart(digits, "0");
}

export function totp(
  secretBase32: string,
  agora = Date.now(),
  digits = DIGITOS
): string {
  const counter = Math.floor(agora / 1000 / PERIODO);
  return hotp(base32Decode(secretBase32), counter, digits);
}

function codigosIguais(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function totpValido(
  secretBase32: string,
  codigo: string,
  agora = Date.now()
): boolean {
  const limpo = codigo.replace(/\s/g, "");
  if (!/^\d{6}$/.test(limpo)) return false;
  for (const delta of [-1, 0, 1]) {
    const esperado = totp(secretBase32, agora + delta * PERIODO * 1000);
    if (codigosIguais(esperado, limpo)) return true;
  }
  return false;
}

export function uriTotp(secret: string, conta: string): string {
  const issuer = "Padrinhos CMM";
  const label = encodeURIComponent(`${issuer}:${conta}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(DIGITOS),
    period: String(PERIODO),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function formatarSegredo(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}
