import { describe, expect, it } from "vitest";
import {
  DIAS_GRACE_EXCLUSAO,
  dataExclusaoDefinitiva,
  diasRestantesExclusao,
  exclusaoEmAndamento,
} from "@/lib/excluir-conta";

describe("excluir-conta", () => {
  it("detecta exclusão em andamento", () => {
    expect(
      exclusaoEmAndamento({
        ativo: false,
        exclusao_solicitada_em: "2026-01-01T00:00:00.000Z",
      })
    ).toBe(true);
    expect(
      exclusaoEmAndamento({ ativo: false, exclusao_solicitada_em: null })
    ).toBe(false);
    expect(
      exclusaoEmAndamento({
        ativo: true,
        exclusao_solicitada_em: "2026-01-01T00:00:00.000Z",
      })
    ).toBe(false);
  });

  it("calcula prazo de 7 dias", () => {
    const solicitada = "2026-01-01T12:00:00.000Z";
    const fim = dataExclusaoDefinitiva(solicitada);
    expect(fim.toISOString()).toBe("2026-01-08T12:00:00.000Z");
    expect(DIAS_GRACE_EXCLUSAO).toBe(7);

    const noDia2 = diasRestantesExclusao(
      solicitada,
      new Date("2026-01-02T12:00:00.000Z")
    );
    expect(noDia2).toBe(6);

    const depois = diasRestantesExclusao(
      solicitada,
      new Date("2026-01-09T12:00:00.000Z")
    );
    expect(depois).toBe(0);
  });
});
