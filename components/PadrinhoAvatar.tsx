import {
  iniciaisNome,
  type PapelPadrinho,
} from "@/lib/padrinhos-perfil-shared";

type Props = {
  nome: string;
  src?: string | null;
  size?: number;
  className?: string;
  /** Papel de staff — tag pequena abaixo do avatar. */
  papel?: PapelPadrinho | null;
};

export function PadrinhoAvatar({
  nome,
  src,
  size = 48,
  className = "",
  papel = null,
}: Props) {
  const dim = { width: size, height: size };
  const foto = src ? (
    // data URL ou URL externa — img nativo evita restrição de host
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      style={dim}
      className={`shrink-0 rounded-full object-cover bg-cmm-bg ${className}`}
    />
  ) : (
    <span
      style={dim}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-cmm-red/20 font-display text-cmm-red ${className}`}
      aria-hidden
    >
      <span style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}>
        {iniciaisNome(nome)}
      </span>
    </span>
  );

  if (!papel) return foto;

  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      {foto}
      <span
        className="rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wider text-cmm-red"
        style={{ fontSize: Math.max(9, Math.round(size * 0.12)) }}
      >
        {papel}
      </span>
    </span>
  );
}
