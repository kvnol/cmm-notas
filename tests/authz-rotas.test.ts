import { afterEach, describe, expect, it } from "vitest";
import { GET as exportGet } from "@/app/api/admin/padrinhos/export/route";
import { GET as adminPadrinhosGet } from "@/app/api/admin/padrinhos/route";
import { PUT as votoPut } from "@/app/api/albuns/[slug]/voto/route";
import { PATCH as comentarioPatch } from "@/app/api/comentarios/[id]/route";
import { GET as meGet } from "@/app/api/me/route";
import { GET as notifGet } from "@/app/api/me/notificacoes/route";

describe("autorização de rotas sensíveis", () => {
  const prevAdmin = process.env.ADMIN_SECRET;
  const prevSession = process.env.SESSION_SECRET;

  afterEach(() => {
    if (prevAdmin === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = prevAdmin;
    if (prevSession === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSession;
  });

  it("export e lista de padrinhos recusam sem papel nem ADMIN_SECRET", async () => {
    process.env.ADMIN_SECRET = "admin-secret-teste";
    process.env.SESSION_SECRET = "session-secret-teste-32chars!!";
    const exportRes = await exportGet(
      new Request("http://local/api/admin/padrinhos/export")
    );
    expect(exportRes.status).toBe(401);

    const lista = await adminPadrinhosGet(
      new Request("http://local/api/admin/padrinhos")
    );
    expect(lista.status).toBe(401);
  });

  it("editar comentário sem sessão é recusado", async () => {
    process.env.SESSION_SECRET = "session-secret-teste-32chars!!";
    const res = await comentarioPatch(
      new Request("http://local/api/comentarios/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: "oi" }),
      }),
      { params: Promise.resolve({ id: "00000000-0000-0000-0000-000000000001" }) }
    );
    expect(res.status).toBe(401);
  });

  it("voto sem sessão não grava em nome de outro", async () => {
    process.env.SESSION_SECRET = "session-secret-teste-32chars!!";
    const res = await votoPut(
      new Request("http://local/api/albuns/x/voto", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nota: 8 }),
      }),
      { params: Promise.resolve({ slug: "x" }) }
    );
    expect(res.status).toBe(401);
  });

  it("/api/me e notificações não vazam sessão anônima", async () => {
    process.env.SESSION_SECRET = "session-secret-teste-32chars!!";
    const me = await meGet();
    expect(me.status).toBe(200);
    const meJson = (await me.json()) as { autenticado?: boolean };
    expect(meJson.autenticado).toBe(false);
    expect(me.headers.get("Cache-Control")).toMatch(/private.*no-store|no-store.*private/);

    const notif = await notifGet(
      new Request("http://local/api/me/notificacoes")
    );
    expect(notif.status).toBe(401);
    expect(notif.headers.get("Cache-Control")).toMatch(/no-store/);
  });
});
