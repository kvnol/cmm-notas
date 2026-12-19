import Image, { type ImageProps } from "next/image";
import {
  CAPA_QUALITY,
  capaPodeOtimizar,
  capaUrlOtimizada,
  type CapaLado,
} from "@/lib/capa-url";

type Props = Omit<ImageProps, "src" | "unoptimized"> & {
  src: string;
  /** Lado no CDN (thumb 250 · card/hero 500). */
  lado?: CapaLado;
};

/** next/image com URL de capa já no tamanho certo + WebP/AVIF quando possível. */
export function CapaImage({
  src,
  lado = 250,
  alt,
  quality = CAPA_QUALITY,
  ...rest
}: Props) {
  const url = capaUrlOtimizada(src, lado) ?? src;
  return (
    <Image
      {...rest}
      src={url}
      alt={alt}
      quality={quality}
      unoptimized={!capaPodeOtimizar(url)}
    />
  );
}
