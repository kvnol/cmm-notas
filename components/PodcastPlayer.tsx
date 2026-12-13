"use client";

import type { PodcastEpisodio } from "@/lib/podcast-rss";
import { usePodcastPlayer } from "./PodcastPlayerProvider";

type Props = {
  episodio: PodcastEpisodio;
  albumSlug: string;
  banda: string;
  albumNome: string;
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

export function PodcastPlayer({
  episodio,
  albumSlug,
  banda,
  albumNome,
}: Props) {
  const { atual, tocando, tocar, toggle } = usePodcastPlayer();
  const duracao = formatarDuracao(episodio.duracao);
  const esteAtivo = atual?.audioUrl === episodio.audioUrl;

  function handlePlay() {
    if (esteAtivo) {
      toggle();
      return;
    }
    tocar({
      ...episodio,
      albumSlug,
      banda,
      albumNome,
    });
  }

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl tracking-wide">Ouvir o episódio</h2>
        {duracao && (
          <span className="text-xs text-cmm-muted">Duração {duracao}</span>
        )}
      </div>
      <p className="text-xs text-cmm-muted line-clamp-2">{episodio.titulo}</p>
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-cmm-border bg-cmm-card p-3">
        <button
          type="button"
          onClick={handlePlay}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cmm-red text-white transition hover:bg-cmm-red-hover"
          aria-label={
            esteAtivo && tocando
              ? "Pausar episódio"
              : esteAtivo
                ? "Continuar episódio"
                : "Tocar episódio"
          }
        >
          {esteAtivo && tocando ? (
            <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
              <path d="M8 5.5v13l11-6.5L8 5.5z" />
            </svg>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-cmm-text">
            {esteAtivo && tocando
              ? "Tocando — continua se você mudar de página"
              : esteAtivo
                ? "Pausado — toque para continuar"
                : "Tocar o episódio do podcast"}
          </p>
          {episodio.link && (
            <a
              href={episodio.link}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-xs text-cmm-muted transition hover:text-cmm-red"
            >
              Abrir no Spotify for Creators →
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
