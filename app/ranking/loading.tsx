import { RankingSkeleton, Skeleton } from "@/components/Skeleton";
import { PAGE_SHELL } from "@/lib/page-shell";

export default function RankingLoading() {
  return (
    <main>
      <div className={`${PAGE_SHELL} py-8`}>
        <Skeleton className="h-10 w-48" />
        <RankingSkeleton />
      </div>
    </main>
  );
}
