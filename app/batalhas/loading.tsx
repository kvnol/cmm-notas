import { BatalhasListSkeleton, Skeleton } from "@/components/Skeleton";

export default function BatalhasLoading() {
  return (
    <main>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-2 h-4 w-72" />
        <BatalhasListSkeleton />
      </div>
    </main>
  );
}
