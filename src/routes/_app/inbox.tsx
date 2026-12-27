import { createFileRoute } from "@tanstack/react-router";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";

export const Route = createFileRoute("/_app/inbox")({
  component: InboxPage,
});

function InboxPage() {
  return (
    <div className="grid h-full min-h-[540px] grid-cols-1 md:grid-cols-[260px_1fr_260px]">
      <section className="flex flex-col bg-surface-subtle">
        <div className="flex h-14 items-center justify-between px-4">
          <h1 className="font-display text-sm font-semibold text-foreground">Inbox</h1>
          <span className="text-xs font-medium text-muted-foreground">0</span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <CogniMascot size={34} mood="idle" trackCursor={false} />
          <p className="mt-3 text-sm font-medium text-foreground">No conversations</p>
        </div>
      </section>

      <section className="hidden flex-col bg-background md:flex">
        <div className="flex h-14 items-center justify-between px-5">
          <span className="text-sm font-medium text-muted-foreground">Open</span>
        </div>
      </section>

      <aside className="hidden flex-col bg-surface-subtle md:flex">
        <div className="flex h-14 items-center gap-4 px-4 text-xs font-medium">
          <span className="text-foreground">Details</span>
          <span className="text-muted-foreground">Cogni</span>
        </div>
        <div className="flex flex-col items-center p-6">
          <ClientAvatar seed="visitor" alt="Visitor" size={40} variant="profiles" shape="circle" />
        </div>
      </aside>
    </div>
  );
}
