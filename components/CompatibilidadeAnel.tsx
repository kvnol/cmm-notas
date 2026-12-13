import {
  corCompatibilidade,
  rotuloNivel,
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
  const progresso = circunferencia * (1 - compatibilidade.percentual / 100);
  const cor = corCompatibilidade(compatibilidade.percentual);
  const rotulo = rotuloNivel(compatibilidade.nivel);

  return (
    <section className="mt-6 flex flex-wrap items-center gap-5 rounded-lg border border-cmm-border bg-cmm-card p-4">
      <div
        className="relative shrink-0"
        style={{ width: tamanho, height: tamanho }}
        role="img"
        aria-label={`Compatibilidade ${compatibilidade.percentual}%, ${rotulo}`}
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
            stroke="#2A2A2A"
            strokeWidth="10"
          />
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
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-3xl tracking-wide text-cmm-text">
            {compatibilidade.percentual}%
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
          Compatibilidade
        </p>
        <p className="mt-1 font-display text-2xl tracking-wide" style={{ color: cor }}>
          {rotulo}
        </p>
        <p className="mt-2 text-xs text-cmm-muted">
          {compatibilidade.bandas_em_comum}{" "}
          {compatibilidade.bandas_em_comum === 1 ? "banda" : "bandas"} ·{" "}
          {compatibilidade.albuns_em_comum}{" "}
          {compatibilidade.albuns_em_comum === 1 ? "álbum" : "álbuns"} ·{" "}
          {compatibilidade.musicas_em_comum}{" "}
          {compatibilidade.musicas_em_comum === 1 ? "música" : "músicas"} ·{" "}
          {compatibilidade.notas_em_comum}{" "}
          {compatibilidade.notas_em_comum === 1
            ? "álbum avaliado em comum"
            : "álbuns avaliados em comum"}
          {compatibilidade.votos_batalha_em_comum > 0 && (
            <>
              {" "}
              · {compatibilidade.votos_batalha_em_comum}{" "}
              {compatibilidade.votos_batalha_em_comum === 1
                ? "voto em batalha em comum"
                : "votos em batalha em comum"}
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-cmm-muted">
          Compara tops (peso maior, sobretudo na mesma posição), notas em álbuns
          (notas mais próximas valem mais) e votos iguais em batalhas.
        </p>
      </div>
    </section>
  );
}
