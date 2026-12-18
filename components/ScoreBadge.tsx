type Props = {
  label: string;
  value: number | null | undefined;
  votos?: number;
};

function formatNota(n: number) {
  return n.toFixed(1);
}

export function ScoreBadge({ label, value, votos }: Props) {
  const tem = value != null && !Number.isNaN(Number(value));
  return (
    <div className="flex min-w-0 w-full flex-1 flex-col rounded border border-cmm-border bg-cmm-bg/60 px-2 py-1.5">
      <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-cmm-muted">
        {label}
      </span>
      <span className="font-display text-lg leading-none text-cmm-text sm:text-xl">
        {tem ? (
          <>
            <span className="text-cmm-red">{formatNota(Number(value))}</span>
            {votos != null && (
              <span className="ml-1 font-sans text-[10px] font-normal text-cmm-muted">
                ({votos} {votos === 1 ? "voto" : "votos"})
              </span>
            )}
          </>
        ) : (
          <span className="text-cmm-muted">—</span>
        )}
      </span>
    </div>
  );
}
