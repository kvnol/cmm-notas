type Props = {
  albumId: number | string;
  titulo?: string;
};

/** Player Deezer (prévias ~30s). Só precisa do ID numérico do álbum. */
export function DeezerEmbed({ albumId, titulo }: Props) {
  const id = String(albumId).trim();
  if (!id || !/^\d+$/.test(id)) return null;

  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl tracking-wide">Deezer</h2>
      <div className="overflow-hidden rounded-lg border border-cmm-border bg-cmm-card">
        <iframe
          title={titulo ? `Deezer — ${titulo}` : "Deezer"}
          src={`https://widget.deezer.com/widget/dark/album/${id}`}
          className="h-[152px] w-full sm:h-[352px]"
          frameBorder={0}
          allow="encrypted-media; clipboard-write"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </section>
  );
}
