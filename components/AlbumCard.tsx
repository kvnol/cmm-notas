import Link from "next/link";
import { trackSelectAlbum } from "@/lib/analytics";
import { CATALOG_SCROLL_KEY } from "@/lib/catalog-url";
import type { AlbumStats } from "@/lib/types";
import { AlbumCover } from "./AlbumCover";
import { ScoreBadge } from "./ScoreBadge";

type Props = {
  album: AlbumStats;
  /** Query string do catálogo para voltar ao mesmo estado */
  catalogQs?: string;
};

export function AlbumCard({ album, catalogQs }: Props) {
  const votado = album.meu_voto != null;
  const href = catalogQs
    ? `/album/${album.slug}?de=${encodeURIComponent(catalogQs)}`
    : `/album/${album.slug}`;

  return (
    <Link
      href={href}
      onClick={() => {
        trackSelectAlbum(album.slug, album.banda);
        try {
          sessionStorage.setItem(CATALOG_SCROLL_KEY, String(window.scrollY));
        } catch {
          /* ignore */
        }
      }}
      className={`group flex flex-col overflow-hidden rounded-lg border bg-cmm-card transition hover:border-cmm-red/70 hover:shadow-red-glow ${
        votado
          ? "border-cmm-red/70"
          : "border-cmm-border"
      }`}
    >
      <AlbumCover
        src={album.capa_url}
        alt={`Capa de ${album.album} — ${album.banda}`}
      />
      <div className="flex flex-1 flex-col gap-2">
        <div className="min-w-0 p-3">
          <p className="truncate text-xs uppercase tracking-wide text-cmm-muted">
            {album.episodio != null ? `Ep. ${album.episodio}` : "—"}
          </p>
          <h2
            className={`truncate font-display text-lg leading-tight tracking-wide group-hover:text-cmm-red ${
              votado ? "text-cmm-red" : ""
            }`}
          >
            {album.banda}
          </h2>
          <p className="truncate text-sm text-cmm-muted">{album.album}</p>
        </div>
        <div className="mt-auto flex gap-2 p-3">
          <ScoreBadge label="Podcast" value={Number(album.nota_podcast)} />
          <ScoreBadge
            label="Padrinhos"
            value={
              album.media_padrinhos != null
                ? Number(album.media_padrinhos)
                : null
            }
            votos={album.qtd_votos}
          />
        </div>
        {album.meu_voto != null && (
          <p className="text-xs bg-cmm-red p-3">
            Sua nota: {Number(album.meu_voto).toFixed(1)}
          </p>
        )}
      </div>
    </Link>
  );
}
