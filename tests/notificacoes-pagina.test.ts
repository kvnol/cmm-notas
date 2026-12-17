import { describe, expect, it } from "vitest";
import {
  limitesDiaSaoPaulo,
  rotuloDiaNotificacao,
  ymdEmSaoPaulo,
} from "@/lib/notificacoes-pagina";

describe("notificacoes-pagina", () => {
  it("ymd em São Paulo", () => {
    // 2026-12-17 02:30 UTC = 2026-12-16 23:30 BRT
    expect(ymdEmSaoPaulo(new Date("2026-12-17T02:30:00.000Z"))).toBe(
      "2026-12-16"
    );
    expect(ymdEmSaoPaulo(new Date("2026-12-17T03:00:00.000Z"))).toBe(
      "2026-12-17"
    );
  });

  it("limites do dia cobrem 24h BRT", () => {
    const { inicio, fim } = limitesDiaSaoPaulo("2026-12-17");
    expect(inicio.toISOString()).toBe("2026-12-17T03:00:00.000Z");
    expect(fim.toISOString()).toBe("2026-12-18T03:00:00.000Z");
    expect(fim.getTime() - inicio.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("rótulo hoje/ontem/data", () => {
    const agora = new Date("2026-12-17T15:00:00.000-03:00");
    expect(rotuloDiaNotificacao("2026-12-17", agora)).toBe("Hoje");
    expect(rotuloDiaNotificacao("2026-12-16", agora)).toBe("Ontem");
    expect(rotuloDiaNotificacao("2026-12-10", agora)).toMatch(/10/);
  });
});
