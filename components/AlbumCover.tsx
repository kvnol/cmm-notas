"use client";

import Image from "next/image";
import { useState } from "react";
import {
  CAPA_QUALITY,
  capaLadoParaVariant,
  capaPodeOtimizar,
  capaUrlOtimizada,
} from "@/lib/capa-url";

type Variant = "thumb" | "card" | "hero";

type Props = {
  src: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  /** thumb ~40–80px · card catálogo · hero página do álbum */
  variant?: Variant;
};

const SIZES_PADRAO: Record<Variant, string> = {
  thumb: "80px",
  // Grade 2/3/5 cols — evita pedir 554px+ quando o card tem ~320 CSS px
  card: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px",
  hero: "(max-width: 768px) 100vw, 320px",
};

export function AlbumCover({
  src,
  alt,
  sizes,
  priority,
  className = "",
  variant = "card",
}: Props) {
  const [erro, setErro] = useState(false);
  const lado = capaLadoParaVariant(variant);
  const otimizada = capaUrlOtimizada(src, lado);
  const show = otimizada && !erro;
  const unoptimized = !otimizada || !capaPodeOtimizar(otimizada);

  return (
    <div
      className={`relative aspect-square overflow-hidden bg-gradient-to-br from-cmm-card via-[#1a0a0e] to-cmm-red/30 ${className}`}
    >
      {show ? (
        <Image
          src={otimizada}
          alt={alt}
          fill
          sizes={sizes ?? SIZES_PADRAO[variant]}
          className="object-cover"
          quality={CAPA_QUALITY}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? "eager" : undefined}
          unoptimized={unoptimized}
          onError={() => setErro(true)}
        />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center"
          aria-hidden
        >
          <div className="h-1/3 w-1/3 rounded-sm bg-cmm-red/40 shadow-red-glow" />
        </div>
      )}
    </div>
  );
}
