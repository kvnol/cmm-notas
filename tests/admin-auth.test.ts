import { describe, expect, it } from "vitest";
import { colunaAdminAusente } from "@/lib/admin-auth";

describe("colunaAdminAusente", () => {
  it("reconhece a coluna admin ausente no Postgres e no cache do PostgREST", () => {
    expect(
      colunaAdminAusente({
        code: "42703",
        message: "column padrinhos.admin does not exist",
      })
    ).toBe(true);
    expect(
      colunaAdminAusente({
        code: "PGRST204",
        message: "Could not find the 'admin' column of 'padrinhos' in the schema cache",
      })
    ).toBe(true);
  });

  it("não trata outro erro como coluna admin ausente", () => {
    expect(
      colunaAdminAusente({
        code: "PGRST204",
        message: "Could not find the 'nickname' column of 'padrinhos' in the schema cache",
      })
    ).toBe(false);
    expect(colunaAdminAusente({ message: "duplicate key value" })).toBe(false);
  });
});
