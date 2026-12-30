"use client";

import { formatDistanceToNow } from "date-fns";

import { History } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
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
  COMPLETED: "bg-success-muted text-[#0b6f6b]",
  FAILED: "bg-destructive/10 text-[#b23a33]",
  PENDING: "bg-tag-bg text-tag-fg",
  RUNNING: "bg-tag-bg text-tag-fg",
  NOT_SENT: "bg-muted text-muted-foreground",
  UNKNOWN: "bg-muted text-muted-foreground",
};

const STATUS_LABEL: Record<string, string> = {
  COMPLETED: "Completed",
  FAILED: "Failed",
  PENDING: "Pending",
  RUNNING: "Running",
  NOT_SENT: "Not sent",
  UNKNOWN: "Unknown",
};

function humanizeActionType(value: string): string {
  const words = value.trim().toLowerCase().replace(/[_-]+/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Action";
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

function formatRelative(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function RecentActionsSection({
  actions,
  pendingApprovals,
  embedded = false,
  className,
}: {
  actions: ActionRow[];
  pendingApprovals: number;
  embedded?: boolean;
  className?: string;
}) {
  return (
    <section
      className={cn(embedded ? undefined : "mt-8", className)}
      aria-labelledby="recent-actions-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="recent-actions-heading"
          className="font-display text-lg font-semibold tracking-tight text-foreground"
        >
          Recent actions
        </h2>
        {pendingApprovals > 0 && (
          <span className="rounded-md bg-tag-bg px-2 py-0.5 text-[11px] font-medium text-tag-fg tabular-nums">
            {pendingApprovals} {pendingApprovals === 1 ? "approval" : "approvals"} pending
          </span>
        )}
      </div>
      {actions.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={History}
          title="No actions yet."
          className="mt-2 rounded-2xl bg-surface-subtle"
        />
      ) : (
        <div className="mt-2 space-y-0.5">
          {actions.map((action) => (
            <div
              key={action.id}
              className="flex flex-col gap-2 rounded-2xl px-3 py-3 transition-[background-color] duration-150 ease-out hover:bg-primary/[0.05] sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">
                  {humanizeActionType(action.actionType)}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
                  <span>{humanizeActionType(action.provider)}</span>
                  <span>{formatRelative(action.createdAt)}</span>
                </div>
                {action.errorMessage && (
                  <div className="mt-1 text-xs break-words text-destructive">
                    {action.errorMessage}
                  </div>
                )}
              </div>
              <span
                className={cn(
                  "shrink-0 self-start rounded-md px-2 py-0.5 text-[11px] font-medium",
                  STATUS_CLASS[action.status] ?? "bg-muted text-muted-foreground",
                )}
              >
                {STATUS_LABEL[action.status] ?? humanizeActionType(action.status)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
