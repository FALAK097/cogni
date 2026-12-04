import { Skeleton } from "@/components/ui/skeleton";

const ROW_COUNT = 4;

export function KnowledgeBaseSkeleton({ rows = ROW_COUNT }: { rows?: number }) {
  return (
    <output aria-busy="true" aria-label="Loading knowledge sources" className="block">
      <div aria-hidden="true" className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-3.5">
            <Skeleton className="size-4 shrink-0 rounded-sm" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-40 max-w-full" />
              <Skeleton className="h-3 w-28 max-w-full" />
            </div>
            <div className="hidden w-20 sm:block">
              <Skeleton className="h-3.5 w-14" />
            </div>
            <div className="hidden w-20 sm:block">
              <Skeleton className="h-3.5 w-14" />
            </div>
            <div className="hidden w-14 sm:block">
              <Skeleton className="h-3.5 w-8" />
            </div>
            <div className="hidden w-24 sm:block">
              <Skeleton className="h-3.5 w-20" />
            </div>
            <Skeleton className="size-7 shrink-0 rounded-md" />
          </div>
        ))}
      </div>
    </output>
  );
}
