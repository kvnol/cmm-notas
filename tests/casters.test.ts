import { describe, expect, it } from "vitest";
import {
  mediaNotasCasters,
  normalizarNotaCasterInput,
} from "@/lib/casters";

describe("casters", () => {
  it("calcula média arredondada a 1 casa", () => {
    expect(mediaNotasCasters([])).toBeNull();
    expect(mediaNotasCasters([8, 9])).toBe(8.5);
    expect(mediaNotasCasters([8, 8, 9])).toBe(8.3);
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
    });
    expect(
      normalizarNotaCasterInput({ nome: " ", nota: 8 })
    ).toBeNull();
    expect(
      normalizarNotaCasterInput({ nome: "X", nota: 11 })
    ).toBeNull();
  });
});
