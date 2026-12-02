"use client";

import Image from "next/image";
import { useState } from "react";

type Props = {
  src: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

export function AlbumCover({
  src,
  alt,
  sizes = "(max-width: 640px) 50vw, 20vw",
  priority,
  className = "",
}: Props) {
  const [erro, setErro] = useState(false);
  const show = src && !erro;

  return (
    <div
      className={`relative aspect-square overflow-hidden bg-gradient-to-br from-cmm-card via-[#1a0a0e] to-cmm-red/30 ${className}`}
    >
      {show ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className="object-cover"
          priority={priority}
          unoptimized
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
