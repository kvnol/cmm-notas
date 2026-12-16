import { RankingSkeleton, Skeleton } from "@/components/Skeleton";

export default function RankingLoading() {
  return (
    <main>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-48" />
        <RankingSkeleton />
      </div>
    </main>
  );
}
