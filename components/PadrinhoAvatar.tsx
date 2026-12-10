import { iniciaisNome } from "@/lib/padrinhos-perfil-shared";

type Props = {
  nome: string;
  src?: string | null;
  size?: number;
  className?: string;
};

export function PadrinhoAvatar({
  nome,
  src,
  size = 48,
  className = "",
}: Props) {
  const dim = { width: size, height: size };
  if (src) {
    return (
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
    );
  }
  return (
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
}
