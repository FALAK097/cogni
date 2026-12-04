import { Skeleton } from "@/components/ui/skeleton";

export function DashboardSkeleton({ label = "Loading Insights" }: { label?: string }) {
  return (
    <output
      aria-busy="true"
      aria-label={label}
      className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 pb-8"
    >
      <div
        aria-hidden="true"
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <Skeleton className="h-7 w-24" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
        </div>
      </div>

      <div aria-hidden="true" className="grid grid-cols-2 gap-6 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2 py-2">
            <Skeleton className="h-3.5 w-24 max-w-full" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-8 border-t border-border pt-8 md:grid-cols-2 xl:grid-cols-4"
      >
        <div className="space-y-4 md:col-span-2 xl:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
          <Skeleton className="h-60 w-full rounded-lg" />
        </div>
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="flex flex-col items-center space-y-5">
            <Skeleton className="mr-auto h-4 w-36" />
            <Skeleton className="size-[180px] rounded-full" />
            <div className="w-full space-y-2.5">
              {Array.from({ length: 3 }).map((__, rowIndex) => (
                <div key={rowIndex} className="flex items-center justify-between gap-3">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-12" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-8 border-t border-border pt-8 lg:grid-cols-2"
      >
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="space-y-4">
            <Skeleton className="h-4 w-32" />
            <div className="divide-y divide-border">
              {Array.from({ length: 4 }).map((__, rowIndex) => (
                <div key={rowIndex} className="py-3">
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </output>
  );
}
