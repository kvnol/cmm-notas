/** Blocos de placeholder para evitar pulo de layout no carregamento. */

type BoneProps = {
  className?: string;
};

export function Skeleton({ className = "" }: BoneProps) {
  return (
    <div
      className={`animate-pulse rounded bg-cmm-border/70 ${className}`}
      aria-hidden
    />
  );
}

export function AlbumCardSkeleton() {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card"
      aria-hidden
    >
      <div className="aspect-square animate-pulse bg-gradient-to-br from-cmm-card via-[#1a0a0e] to-cmm-red/20" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
      <div className="mt-auto flex gap-2 p-3">
        <Skeleton className="h-12 flex-1 rounded" />
        <Skeleton className="h-12 flex-1 rounded" />
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({
  qtd = 10,
}: {
  qtd?: number;
}) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      role="status"
      aria-label="Carregando catálogo"
    >
      <span className="sr-only">Carregando catálogo…</span>
      {Array.from({ length: qtd }).map((_, i) => (
        <AlbumCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function RankingBlockSkeleton() {
  return (
    <section
      className="flex max-h-[480px] min-h-[22rem] flex-col overflow-hidden rounded-lg border border-cmm-border bg-cmm-card"
      aria-hidden
    >
      <header className="shrink-0 border-b border-cmm-border px-4 py-3">
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-2 h-3 w-1/3" />
      </header>
      <div className="flex-1 space-y-2 px-3 py-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2.5 px-1.5 py-1.5">
            <Skeleton className="h-4 w-6 shrink-0" />
            <Skeleton className="h-10 w-10 shrink-0 rounded" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-8 shrink-0" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function RankingSkeleton({ qtd = 9 }: { qtd?: number }) {
  return (
    <div
      className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-label="Carregando ranking"
    >
      <span className="sr-only">Carregando ranking…</span>
      {Array.from({ length: qtd }).map((_, i) => (
        <RankingBlockSkeleton key={i} />
      ))}
    </div>
  );
}

export function ListaCardSkeleton() {
  return (
    <div
      className="rounded-lg border border-cmm-border bg-cmm-card p-4"
      aria-hidden
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-5 w-16" />
      </div>
      <Skeleton className="mt-3 h-3 w-1/2" />
      <Skeleton className="mt-2 h-3 w-1/3" />
    </div>
  );
}

export function BatalhasListSkeleton({ qtd = 4 }: { qtd?: number }) {
  return (
    <div
      className="mt-8 space-y-3"
      role="status"
      aria-label="Carregando batalhas"
    >
      <span className="sr-only">Carregando batalhas…</span>
      {Array.from({ length: qtd }).map((_, i) => (
        <ListaCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function BatalhaDetalheSkeleton() {
  return (
    <div
      className="mx-auto max-w-4xl px-4 py-8 sm:px-6"
      role="status"
      aria-label="Carregando batalha"
    >
      <span className="sr-only">Carregando batalha…</span>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-4 h-10 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
      <div className="mt-8 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-cmm-border bg-cmm-card p-4"
          >
            <Skeleton className="mb-3 h-4 w-20" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-24 rounded-lg" />
              <Skeleton className="h-24 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ComentarioSkeleton() {
  return (
    <li className="flex gap-3 py-3" aria-hidden>
      <Skeleton className="h-16 w-8 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </li>
  );
}

export function ComentariosSkeleton({ qtd = 4 }: { qtd?: number }) {
  return (
    <ul
      className="mt-6 divide-y divide-cmm-border"
      role="status"
      aria-label="Carregando comentários"
    >
      <span className="sr-only">Carregando comentários…</span>
      {Array.from({ length: qtd }).map((_, i) => (
        <ComentarioSkeleton key={i} />
      ))}
    </ul>
  );
}

export function AlbumPageSkeleton() {
  return (
    <div
      className="mx-auto max-w-5xl px-4 py-6 sm:px-6"
      role="status"
      aria-label="Carregando álbum"
    >
      <span className="sr-only">Carregando álbum…</span>
      <Skeleton className="h-4 w-36" />
      <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
        <div className="aspect-square animate-pulse rounded-lg border border-cmm-border bg-gradient-to-br from-cmm-card via-[#1a0a0e] to-cmm-red/20" />
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-5 w-1/2" />
          </div>
          <div className="flex max-w-md gap-3">
            <Skeleton className="h-14 flex-1" />
            <Skeleton className="h-14 flex-1" />
          </div>
          <Skeleton className="h-24 w-full max-w-md" />
        </div>
      </div>
    </div>
  );
}

export function CatalogPageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap gap-2">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-28" />
      </div>
      <CatalogGridSkeleton />
    </div>
  );
}

/** Perfil público (/padrinho/[id]) e edição (/perfil). */
export function PerfilSkeleton() {
  return (
    <div
      className="mx-auto max-w-5xl px-4 py-6 sm:px-6"
      role="status"
      aria-label="Carregando perfil"
    >
      <span className="sr-only">Carregando perfil…</span>
      <Skeleton className="h-4 w-40" />
      <div className="mt-5 flex flex-wrap items-start gap-5">
        <Skeleton className="h-28 w-28 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-40" />
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-20" />
          </div>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-cmm-border bg-cmm-card p-4"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-2 h-8 w-14" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-cmm-border bg-cmm-card p-4"
          >
            <Skeleton className="h-5 w-28" />
            <div className="mt-3 space-y-2">
              {Array.from({ length: 5 }).map((__, j) => (
                <Skeleton key={j} className="h-4 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
