"use client";

import { formatDistanceToNow } from "date-fns";

import { cn } from "@/lib/utils";

export type ActionRow = {
  id: string;
  provider: string;
  actionType: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

const STATUS_CLASS: Record<string, string> = {
  COMPLETED: "bg-primary/12 text-primary",
  FAILED: "bg-destructive/10 text-destructive",
  PENDING: "bg-accent text-foreground",
  RUNNING: "bg-accent text-foreground",
  NOT_SENT: "bg-muted text-muted-foreground",
  UNKNOWN: "bg-muted text-muted-foreground",
};

function formatRelative(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function RecentActionsSection({
  actions,
  pendingApprovals,
}: {
  actions: ActionRow[];
  pendingApprovals: number;
}) {
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Recent actions</h2>
        {pendingApprovals > 0 && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {pendingApprovals} pending approvals
          </span>
        )}
      </div>
      <div className="mt-2 space-y-0.5">
        {actions.length === 0 ? (
          <div className="rounded-2xl bg-surface-subtle px-5 py-8 text-center text-sm text-muted-foreground">
            No actions yet.
          </div>
        ) : (
          actions.map((action) => (
            <div
              key={action.id}
              className="flex flex-col gap-2 rounded-2xl px-3 py-3 transition-colors duration-150 ease-out hover:bg-surface-subtle sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">
                  {action.actionType}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
                  <span>{action.provider}</span>
                  <span>{formatRelative(action.createdAt)}</span>
                </div>
                {action.errorMessage && (
                  <div className="mt-1 text-xs text-destructive">{action.errorMessage}</div>
                )}
              </div>
              <span
                className={cn(
                  "shrink-0 self-start rounded-md px-2 py-0.5 text-[11px] font-medium",
                  STATUS_CLASS[action.status] ?? "bg-muted text-muted-foreground",
                )}
              >
                {action.status}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
