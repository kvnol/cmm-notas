import { CAVEIRINHA, formatarCaveirinhas } from "@/lib/caveirinhas";

type Props = {
  value: number;
  className?: string;
  casas?: number;
};

/** Nota 0–10 com 💀 — unidade “caveirinhas” do CMM. */
export function NotaCaveirinha({ value, className = "", casas = 1 }: Props) {
  const texto = Number(value).toFixed(casas);
  return (
    <span className={className} aria-label={formatarCaveirinhas(value, casas)}>
      <span aria-hidden className="mr-0.5 opacity-90">
        {CAVEIRINHA}
      </span>
      {texto}
    </span>
  );
}
