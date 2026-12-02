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

  const meta = r.detalhes?.metadata as
    | {
        novos_ano?: number;
        novos_genero?: number;
        lotes?: number;
        sem_metadata_restantes?: number;
        na_fila?: number;
        aguardando_retry?: number;
      }
    | undefined;
  console.log(
    [
      "",
      r.pulado
        ? "Planilha sem mudanças (pulado) — capas/metadados pendentes ainda rodam."
        : "Planilha sincronizada.",
      `Capas: ${r.capas_encontradas}/${r.capas_buscadas} (restam ${r.sem_capa_restantes})`,
      `Metadados: +${meta?.novos_ano ?? 0} anos, +${meta?.novos_genero ?? 0} gêneros · ${r.metadata_buscada} consultados em ${meta?.lotes ?? "?"} lote(s)`,
      `Incompletos (sem ano ou gênero): ${r.sem_metadata_restantes} · na fila agora: ${meta?.na_fila ?? "?"} · aguardando retry (7d): ${meta?.aguardando_retry ?? "?"}`,
      meta?.na_fila === 0 && (r.sem_metadata_restantes ?? 0) > 0
        ? "Nada novo na fila: restos são typos/títulos de episódio ou Deezer sem gênero. Use --forcar para tentar de novo, ou corrija a planilha."
        : "",
    ]
      .filter(Boolean)
      .join("\n")
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
