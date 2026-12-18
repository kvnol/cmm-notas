import { NotaCaveirinha } from "@/components/NotaCaveirinha";

type UnidadeContador = "voto" | "nota";

const UNIDADES: Record<
  UnidadeContador,
  { singular: string; plural: string }
> = {
  voto: { singular: "voto", plural: "votos" },
  nota: { singular: "nota", plural: "notas" },
};

type Props = {
  label: string;
  value: number | null | undefined;
  votos?: number;
  /** Unidade do contador entre parênteses. Padrão: voto(s). */
  unidade?: UnidadeContador;
  /** Maior no detalhe do álbum; compacto no card do catálogo. */
  size?: "sm" | "lg";
  /** Chevron sutil — sugere detalhe ao clicar (sem texto). */
  detalhe?: boolean;
  className?: string;
};

export function ScoreBadge({
  label,
  value,
  votos,
  unidade = "voto",
  size = "sm",
  detalhe = false,
  className = "",
}: Props) {
  const tem = value != null && !Number.isNaN(Number(value));
  const u = UNIDADES[unidade];
  const lg = size === "lg";

  return (
    <div
      className={`flex min-w-0 w-full flex-1 items-center gap-2 rounded border border-cmm-border bg-cmm-bg/60 transition group-hover:border-cmm-red/70 ${
        lg ? "px-3 py-3" : "px-2 py-1.5"
      } ${className}`}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <span
          className={`block truncate font-semibold uppercase tracking-wider text-cmm-muted ${
            lg ? "text-xs" : "text-[10px]"
          }`}
        >
          {label}
        </span>
        <span
          className={`mt-0.5 block font-display leading-none text-cmm-text ${
            lg ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl"
          }`}
        >
          {tem ? (
            <>
              <NotaCaveirinha
                value={Number(value)}
                className="text-cmm-red"
              />
              {votos != null && (
                <span
                  className={`ml-1.5 font-sans font-normal text-cmm-muted ${
                    lg ? "text-xs" : "text-[10px]"
                  }`}
                >
                  ({votos} {votos === 1 ? u.singular : u.plural})
                </span>
              )}
            </>
          ) : (
            <span className="text-cmm-muted">—</span>
          )}
        </span>
      </div>
      {detalhe ? (
        <span
          className={`shrink-0 text-cmm-muted/50 transition group-hover:translate-x-0.5 group-hover:text-cmm-red ${
            lg ? "text-xl" : "text-base"
          }`}
          aria-hidden
        >
          ›
        </span>
      ) : null}
    </div>
  );
}
