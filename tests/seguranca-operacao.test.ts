import { afterEach, describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { verificarAdmin, verificarCron } from "@/lib/auth";
import { HEALTH_CHECKS } from "@/lib/health-schema";
import { secretsIguais } from "@/lib/timing-safe";

describe("secretsIguais", () => {
  it("aceita iguais e rejeita diferentes ou vazios", () => {
    expect(secretsIguais("abc", "abc")).toBe(true);
    expect(secretsIguais("abc", "abd")).toBe(false);
    expect(secretsIguais("abc", "abcd")).toBe(false);
    expect(secretsIguais("", "abc")).toBe(false);
    expect(secretsIguais(null, "abc")).toBe(false);
  });
});

describe("verificarCron / verificarAdmin", () => {
  const prevCron = process.env.CRON_SECRET;
  const prevAdmin = process.env.ADMIN_SECRET;

  afterEach(() => {
    if (prevCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCron;
    if (prevAdmin === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = prevAdmin;
  });

  it("cron exige Bearer com o secret", () => {
    process.env.CRON_SECRET = "cron-secret-teste";
    expect(
      verificarCron(
        new Request("http://local/api/cron/sync", {
          headers: { authorization: "Bearer cron-secret-teste" },
        })
      )
    ).toBe(true);
    expect(
      verificarCron(
        new Request("http://local/api/cron/sync", {
          headers: { authorization: "Bearer outro" },
        })
      )
    ).toBe(false);
    expect(verificarCron(new Request("http://local/api/cron/sync"))).toBe(
      false
    );
  });

  it("admin aceita Bearer ou x-admin-secret", () => {
    process.env.ADMIN_SECRET = "admin-secret-teste";
    expect(
      verificarAdmin(
        new Request("http://local/api/admin", {
          headers: { authorization: "Bearer admin-secret-teste" },
        })
      )
    ).toBe(true);
    expect(
      verificarAdmin(
        new Request("http://local/api/admin", {
          headers: { "x-admin-secret": "admin-secret-teste" },
        })
      )
    ).toBe(true);
    expect(
      verificarAdmin(
        new Request("http://local/api/admin", {
          headers: { "x-admin-secret": "errado" },
        })
      )
    ).toBe(false);
  });
});

describe("GET /api/health", () => {
  const prevCron = process.env.CRON_SECRET;
  const prevAdmin = process.env.ADMIN_SECRET;

  afterEach(() => {
    if (prevCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCron;
    if (prevAdmin === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = prevAdmin;
  });

  it("recusa sem secret", async () => {
    process.env.CRON_SECRET = "cron-secret-teste";
    process.env.ADMIN_SECRET = "admin-secret-teste";
    const res = await healthGet(new Request("http://local/api/health"));
    expect(res.status).toBe(401);
  });

  it("lista as tabelas esperadas da medição e da operação", () => {
    const ids = HEALTH_CHECKS.map((c) => c.id);
    expect(ids).toContain("votos");
    expect(ids).toContain("schema_migrations");
    expect(ids).toContain("login_rate_limit");
    expect(ids).toContain("album_notas_casters");
    expect(
      HEALTH_CHECKS.find((c) => c.id === "votos")?.colunas
    ).toContain("via_reco");
  });
});
