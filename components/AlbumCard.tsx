import Link from "next/link";
import { trackSelectAlbum } from "@/lib/analytics";
import { CATALOG_SCROLL_KEY } from "@/lib/catalog-url";
import type { AlbumStats } from "@/lib/types";
import { notaPessoalValida } from "@/lib/votos";
import { AlbumCover } from "./AlbumCover";
import { ScoreBadge } from "./ScoreBadge";

type Props = {
  album: AlbumStats;
  /** Query string do catálogo para voltar ao mesmo estado */
  catalogQs?: string;
  /** Primeiras capas above-the-fold (LCP) — sem lazy, fetchpriority high */
  priority?: boolean;
};

export function AlbumCard({ album, catalogQs, priority = false }: Props) {
  const minhaNota = notaPessoalValida(album.meu_voto)
    ? album.meu_voto
    : null;
  const votado = minhaNota != null;
  const qtdComentarios = Number(album.qtd_comentarios ?? 0);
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
      <div className="relative">
        <AlbumCover
          src={album.capa_url}
          alt={`Capa de ${album.album} — ${album.banda}`}
          priority={priority}
        />
        {qtdComentarios > 0 && (
          <span
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-1 text-xs tabular-nums text-cmm-text backdrop-blur-sm"
            aria-label={`${qtdComentarios} comentário${qtdComentarios === 1 ? "" : "s"}`}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {qtdComentarios}
          </span>
        )}
      </div>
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
        {minhaNota != null && (
          <p className="bg-cmm-red-solid p-3 text-xs text-white">
            Sua nota: {minhaNota.toFixed(1)}
          </p>
        )}
      </div>
    </Link>
  );
}
