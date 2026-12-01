import { ConversationRowSkeleton } from "@/components/widget/conversation-row-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { panelBoxClassName } from "@/components/widget/conversation-layout";

function ConversationRowsSkeleton() {
  return (
    <div className="space-y-1 px-2 pb-2">
      <div className="flex items-center gap-2 p-2" aria-hidden="true">
        <Skeleton className="h-9 flex-1 rounded-lg" />
        <Skeleton className="size-9 rounded-lg" />
      </div>
      <div aria-hidden="true" className="space-y-1">
        {Array.from({ length: 6 }).map((_, index) => (
          <ConversationRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

function ConversationThreadSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        aria-hidden="true"
        className="flex items-center gap-3 border-b border-border px-4 py-4 sm:px-6"
      >
        <Skeleton className="size-7 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Skeleton className="h-4 w-32 max-w-full" />
          <Skeleton className="h-3 w-24 max-w-full" />
        </div>
        <Skeleton className="hidden h-8 w-20 rounded-lg sm:block" />
        <Skeleton className="size-8 rounded-lg" />
      </div>
      <div
        aria-hidden="true"
        className="flex min-h-0 flex-1 flex-col justify-end gap-5 overflow-hidden p-4 sm:p-6"
      >
        <Skeleton className="mx-auto h-3 w-28" />
        <Skeleton className="h-14 w-3/4 max-w-[420px] rounded-xl" />
        <Skeleton className="ml-auto h-12 w-2/3 max-w-[360px] rounded-xl" />
        <Skeleton className="h-20 w-4/5 max-w-[460px] rounded-xl" />
      </div>
      <div aria-hidden="true" className="border-t border-border p-3 sm:p-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="mt-2 flex items-center justify-between">
          <div className="flex gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

function ContactDetailsSkeleton() {
  return (
    <div aria-hidden="true" className="divide-y divide-border">
      <div className="space-y-3 px-4 py-4">
        <Skeleton className="h-3.5 w-16" />
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-36 max-w-full" />
          </div>
        </div>
      </div>
      <div className="space-y-3 px-4 py-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-4/5" />
      </div>
      <div className="space-y-3 px-4 py-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-full rounded-lg" />
        <Skeleton className="h-8 w-full rounded-lg" />
      </div>
    </div>
  );
}

export default function InboxLoading() {
  return (
    <output
      aria-busy="true"
      aria-label="Loading Inbox"
      className="flex h-full min-h-0 flex-col overflow-hidden bg-card"
    >
      <div aria-hidden="true" className="shrink-0 space-y-2 px-4 py-3 sm:px-5 xl:hidden">
        <Skeleton className="h-6 w-16" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
      <div className="flex min-h-0 flex-1 border-t border-border xl:border-t-0">
        <div
          aria-hidden="true"
          className="hidden w-44 shrink-0 flex-col gap-1 border-r border-border bg-background px-3 py-5 xl:flex 2xl:w-48"
        >
          <Skeleton className="mx-3 mb-2 h-3.5 w-20" />
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full rounded-xl" />
          ))}
        </div>
        <div
          aria-hidden="true"
          className={`${panelBoxClassName} w-full shrink-0 lg:w-[300px] xl:w-[304px]`}
        >
          <ConversationRowsSkeleton />
        </div>
        <section
          aria-hidden="true"
          className={`${panelBoxClassName} hidden min-w-0 flex-1 flex-col lg:flex`}
        >
          <ConversationThreadSkeleton />
        </section>
        <section
          aria-hidden="true"
          className="hidden w-[264px] shrink-0 border-l border-border bg-card min-[1440px]:block"
        >
          <ContactDetailsSkeleton />
        </section>
      </div>
    </output>
  );
}
