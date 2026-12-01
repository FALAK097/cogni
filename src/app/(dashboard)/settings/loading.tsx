import { ContentLayout } from "@/components/app-nav/content-layout";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <ContentLayout>
      <output
        aria-busy="true"
        aria-label="Loading workspace settings"
        className="mx-auto block w-full max-w-[1120px] space-y-6 pb-10"
      >
        <header aria-hidden="true">
          <Skeleton className="h-8 w-28" />
        </header>

        <div
          aria-hidden="true"
          className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12"
        >
          <div className="flex gap-2 border-b border-border pb-2 lg:w-52 lg:shrink-0 lg:flex-col lg:border-b-0 lg:pb-0">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-24 shrink-0 rounded-md lg:w-full" />
            ))}
          </div>

          <div className="min-w-0 flex-1 space-y-6">
            <Skeleton className="h-6 w-32" />
            <div className="max-w-lg space-y-5">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
              ))}
              <Skeleton className="h-9 w-28 rounded-md" />
            </div>
          </div>
        </div>
      </output>
    </ContentLayout>
  );
}
