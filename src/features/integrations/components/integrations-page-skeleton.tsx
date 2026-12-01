import { Skeleton } from "@/components/ui/skeleton";

export function IntegrationsPageSkeleton() {
  return (
    <output aria-busy="true" aria-label="Loading integrations" className="block space-y-8">
      <div
        aria-hidden="true"
        className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-9 w-full sm:w-64" />
      </div>

      <div aria-hidden="true" className="space-y-8">
        {Array.from({ length: 3 }).map((_, categoryIndex) => (
          <section key={categoryIndex} className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-16" />
            </div>
            <div className="divide-y divide-border">
              {Array.from({ length: 3 }).map((__, rowIndex) => (
                <div
                  key={rowIndex}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 py-3.5 sm:grid-cols-[220px_minmax(0,1fr)_96px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Skeleton className="size-6 shrink-0 rounded-md" />
                    <Skeleton className="h-4 w-28 max-w-full" />
                  </div>
                  <Skeleton className="order-3 col-span-2 h-4 w-3/4 max-w-md sm:order-none sm:col-span-1" />
                  <Skeleton className="h-4 w-16 justify-self-end" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </output>
  );
}
