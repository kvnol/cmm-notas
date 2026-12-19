import { describe, expect, it } from "vitest";
import {
  mediaNotasCasters,
  normalizarNotaCasterInput,
  notaCasterConfirmada,
} from "@/lib/casters";

describe("casters", () => {
  it("calcula média arredondada para cima a 1 casa", () => {
    expect(mediaNotasCasters([])).toBeNull();
    expect(mediaNotasCasters([8, 9])).toBe(8.5);
    // (8+8+9)/3 = 8,333… → 8,4
    expect(mediaNotasCasters([8, 8, 9])).toBe(8.4);
    // 7,28 → 7,3
    expect(mediaNotasCasters([7.28])).toBe(7.3);
    expect(mediaNotasCasters([7.2])).toBe(7.2);
  });

  it("normaliza input de nota/nome", () => {
    expect(
      normalizarNotaCasterInput({
        nome: "  Rômulo  ",
        nota: 8.55,
        padrinho_id: "abc",
      })
    ).toEqual({
      nome: "Rômulo",
      nota: 8.6,
      padrinho_id: "abc",
      origem: "manual",
      trecho_inicio_seg: null,
    });
    expect(
      normalizarNotaCasterInput({ nome: " ", nota: 8 })
    ).toBeNull();
    expect(
      normalizarNotaCasterInput({ nome: "X", nota: 11 })
    ).toBeNull();
  });

  it("aceita nota só com nome (sem padrinho) para mesclar depois", () => {
    expect(
      normalizarNotaCasterInput({ nome: "Daniel", nota: 7 })
    ).toEqual({
      nome: "Daniel",
      nota: 7,
      padrinho_id: null,
      origem: "manual",
      trecho_inicio_seg: null,
    });
  });

  it("nota de transcrição só entra no público depois de confirmar", () => {
    expect(
      notaCasterConfirmada({ origem: "transcricao", confirmado_em: null })
    ).toBe(false);
    expect(
      notaCasterConfirmada({
        origem: "transcricao",
        confirmado_em: "2026-12-19T00:00:00Z",
      })
    ).toBe(true);
    expect(
      notaCasterConfirmada({ origem: "manual", confirmado_em: undefined })
    ).toBe(true);
  });
});
