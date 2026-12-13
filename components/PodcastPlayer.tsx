import type { PodcastEpisodio } from "@/lib/podcast-rss";

type Props = {
  episodio: PodcastEpisodio;
};

function formatarDuracao(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const total = Number(raw);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  return raw;
}

export function PodcastPlayer({ episodio }: Props) {
  const duracao = formatarDuracao(episodio.duracao);

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl tracking-wide">Ouvir o episódio</h2>
        {duracao && (
          <span className="text-xs text-cmm-muted">Duração {duracao}</span>
        )}
      </div>
      <p className="text-xs text-cmm-muted line-clamp-2">{episodio.titulo}</p>
      <div className="rounded-lg border border-cmm-border bg-cmm-card p-3">
        <audio
          controls
          preload="none"
          className="w-full"
          src={episodio.audioUrl}
        >
          Seu navegador não reproduz áudio HTML5.
        </audio>
      </div>
      {episodio.link && (
        <a
          href={episodio.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs text-cmm-muted transition hover:text-cmm-red"
        >
          Abrir no Spotify for Creators →
        </a>
      )}
    </section>
  );
}
