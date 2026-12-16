import { BatalhasListSkeleton, Skeleton } from "@/components/Skeleton";
import { PAGE_SHELL } from "@/lib/page-shell";

export default function BatalhasLoading() {
  return (
    <main>
      <div className={`${PAGE_SHELL} py-8`}>
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-2 h-4 w-72" />
        <BatalhasListSkeleton />
      </div>
    </main>
  );
}
