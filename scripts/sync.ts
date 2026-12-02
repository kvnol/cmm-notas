/**
 * Sincronização local da planilha.
 * Uso: npm run sync
 *      npm run sync -- --forcar
 */
import fs from "fs";
import path from "path";

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const p = path.join(process.cwd(), name);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (!m) continue;
      let v = m[2].trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      // remove comentário inline simples
      const hash = v.indexOf(" #");
      if (hash > 0) v = v.slice(0, hash).trim();
      if (!process.env[m[1]]) process.env[m[1]] = v;
    }
  }
}

async function main() {
  loadEnv();
  const { sincronizarPlanilha } = await import("../lib/sync");
  const forcar = process.argv.includes("--forcar");
  console.log("Iniciando sync…", forcar ? "(forçar)" : "");
  const r = await sincronizarPlanilha({ origem: "manual", forcar });
  console.log(JSON.stringify(r, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
