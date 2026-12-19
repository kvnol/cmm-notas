import { timingSafeEqual } from "crypto";

/** Comparação em tempo constante; tamanhos diferentes falham sem vazar o secret. */
export function secretsIguais(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  if (!a || !b) return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba);
    return false;
  }
  return timingSafeEqual(ba, bb);
}
