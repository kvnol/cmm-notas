type Props = {
  distribuicao: { faixa: string; qtd: number }[];
};

export function VoteDistribution({ distribuicao }: Props) {
  const max = Math.max(1, ...distribuicao.map((d) => d.qtd));
  const temVotos = distribuicao.some((d) => d.qtd > 0);

  if (!temVotos) {
    return (
      <p className="text-sm text-cmm-muted">Ainda não há votos dos padrinhos.</p>
    );
  }

  return (
    <div className="space-y-1.5" role="img" aria-label="Distribuição de votos">
      {distribuicao.map((d) => (
        <div key={d.faixa} className="flex items-center gap-2 text-xs">
          <span className="w-6 shrink-0 text-right font-display text-cmm-muted">
            {d.faixa}
          </span>
          <div className="h-3 flex-1 overflow-hidden rounded bg-cmm-border/60">
            <div
              className="h-full rounded bg-cmm-red transition-all"
              style={{ width: `${(d.qtd / max) * 100}%` }}
            />
          </div>
          <span className="w-6 shrink-0 text-cmm-muted">{d.qtd}</span>
        </div>
      ))}
    </div>
  );
}
