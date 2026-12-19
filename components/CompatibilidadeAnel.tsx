import {
  corCompatibilidade,
  estadoExibicaoCompatibilidade,
  rotuloEstadoCompatibilidade,
  type Compatibilidade,
} from "@/lib/compatibilidade";

export function CompatibilidadeAnel({
  compatibilidade,
}: {
  compatibilidade: Compatibilidade;
}) {
  const tamanho = 132;
  const raio = 54;
  const circunferencia = 2 * Math.PI * raio;
  const estado = estadoExibicaoCompatibilidade(compatibilidade);
  const comEvidencia = estado === "suficiente";
  const progresso = comEvidencia
    ? circunferencia * (1 - compatibilidade.percentual / 100)
    : circunferencia;
  const cor = comEvidencia
    ? corCompatibilidade(compatibilidade.percentual)
    : "rgb(120, 120, 120)";
  const rotulo = rotuloEstadoCompatibilidade(compatibilidade);

  return (
    <section className="mt-6 flex flex-wrap items-center gap-5 rounded-lg border border-cmm-border bg-cmm-card p-4">
      <div
        className="relative shrink-0"
        style={{ width: tamanho, height: tamanho }}
        role="img"
        aria-label={
          comEvidencia
            ? `Compatibilidade ${compatibilidade.percentual}%, ${rotulo}`
            : `Compatibilidade: ${rotulo.toLowerCase()}`
        }
      >
        <svg
          width={tamanho}
          height={tamanho}
          viewBox={`0 0 ${tamanho} ${tamanho}`}
          aria-hidden
        >
          <circle
            cx={tamanho / 2}
            cy={tamanho / 2}
            r={raio}
            fill="none"
            stroke="rgb(var(--cmm-border))"
            strokeWidth="10"
          />
          {comEvidencia && (
            <circle
              cx={tamanho / 2}
              cy={tamanho / 2}
              r={raio}
              fill="none"
              stroke={cor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circunferencia}
              strokeDashoffset={progresso}
              transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-3xl tracking-wide text-cmm-text">
            {comEvidencia ? `${compatibilidade.percentual}%` : "—"}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
          Compatibilidade
        </p>
        <p className="mt-1 font-display text-2xl tracking-wide text-cmm-text">
          {rotulo}
        </p>
        <p className="mt-2 text-xs text-cmm-muted">
          {compatibilidade.bandas_em_comum}{" "}
          {compatibilidade.bandas_em_comum === 1 ? "banda" : "bandas"} ·{" "}
          {compatibilidade.albuns_em_comum}{" "}
          {compatibilidade.albuns_em_comum === 1 ? "álbum" : "álbuns"} ·{" "}
          {compatibilidade.musicas_em_comum}{" "}
          {compatibilidade.musicas_em_comum === 1 ? "música" : "músicas"}
          {compatibilidade.notas_em_comum > 0 && (
            <>
              {" "}
              · {compatibilidade.notas_em_comum}{" "}
              {compatibilidade.notas_em_comum === 1 ? "nota" : "notas"}
            </>
          )}
          {compatibilidade.votos_batalha_em_comum > 0 && (
            <>
              {" "}
              · {compatibilidade.votos_batalha_em_comum}{" "}
              {compatibilidade.votos_batalha_em_comum === 1
                ? "batalha"
                : "batalhas"}
            </>
          )}
        </p>
      </div>
    </section>
  );
}
