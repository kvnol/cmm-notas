"use client";

import {
  iniciaisNome,
  type PapelPadrinho,
} from "@/lib/padrinhos-perfil-shared";
import { useIsOnline } from "@/components/PresenceProvider";

type Props = {
  nome: string;
  src?: string | null;
  size?: number;
  className?: string;
  /** Papel de staff — tag pequena abaixo do avatar. */
  papel?: PapelPadrinho | null;
  /** Ícone de microfone (canto superior direito). */
  ehCaster?: boolean;
  /** Id do padrinho — borda verde se estiver online no site. */
  padrinhoId?: string | null;
  /** Força indicador online (sobrescreve presença). */
  online?: boolean;
};

function MicIcon({ size }: { size: number }) {
  const s = Math.max(10, Math.round(size * 0.36));
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="text-white"
    >
      <path
        d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z"
        fill="currentColor"
      />
      <path
        d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.93V21a1 1 0 1 0 2 0v-3.07A7 7 0 0 0 19 11Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PadrinhoAvatar({
  nome,
  src,
  size = 48,
  className = "",
  papel = null,
  ehCaster = false,
  padrinhoId = null,
  online: onlineProp,
}: Props) {
  const onlineCtx = useIsOnline(padrinhoId);
  const online = onlineProp ?? onlineCtx;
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

  const comBadge = (
    <span
      className={`relative inline-flex shrink-0 rounded-full ${
        online ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-cmm-bg" : ""
      }`}
      style={dim}
      title={online ? "Online" : undefined}
      aria-label={online ? `${nome} (online)` : undefined}
    >
      {foto}
      {ehCaster ? (
        <span
          className="absolute -right-0.5 -top-0.5 inline-flex items-center justify-center rounded-full bg-cmm-red shadow-sm ring-2 ring-cmm-card"
          style={{
            width: Math.max(14, Math.round(size * 0.38)),
            height: Math.max(14, Math.round(size * 0.38)),
          }}
          title="Caster"
          aria-label="Caster"
        >
          <MicIcon size={size} />
        </span>
      ) : null}
    </span>
  );

  if (!papel) return comBadge;

  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      {comBadge}
      <span
        className="rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wider text-cmm-red"
        style={{ fontSize: Math.max(9, Math.round(size * 0.12)) }}
      >
        {papel}
      </span>
    </span>
  );
}
