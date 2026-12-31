import type { DashboardAnalytics } from "@/features/analytics/types";

import { formatCount } from "../utils";

type FunnelSegment = {
  key: string;
  label: string;
  count: number;
  color: string;
};

export function ResolutionFunnelPanel({
  funnel,
  involvementRate,
  leadsCaptured,
}: {
  funnel: DashboardAnalytics["resolutionFunnel"];
  involvementRate: DashboardAnalytics["kpis"]["aiInvolvementRate"];
  leadsCaptured: DashboardAnalytics["kpis"]["leadsCaptured"];
}) {
  const total = funnel.total;
  const segments: FunnelSegment[] = [
    {
      key: "confirmed",
      label: "Confirmed resolved",
      count: funnel.confirmedResolved,
      color: "var(--chart-4)",
    },
    {
      key: "assumed",
      label: "Assumed resolved",
      count: funnel.assumedResolved,
      color: "var(--chart-1)",
    },
    {
      key: "handoff",
      label: "Handed off",
      count: funnel.handedOff,
      color: "var(--chart-2)",
    },
    {
      key: "open",
      label: "In progress",
      count: funnel.inProgress,
      color: "var(--chart-5)",
    },
    {
      key: "team",
      label: "Team only",
      count: funnel.teamOnly,
      color: "var(--chart-3)",
    },
    {
      key: "noReply",
      label: "No public reply",
      count: funnel.noReply,
      color: "var(--muted-foreground)",
    },
  ];

  return (
    <section
      aria-labelledby="resolution-funnel-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="resolution-funnel-heading" className="text-sm font-semibold text-foreground">
          Resolution breakdown
        </h2>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {formatCount(total)} total
        </span>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 items-center justify-center py-8 text-sm text-muted-foreground">
          No conversations yet.
        </div>
      ) : (
        <>
          <div
            className="mt-4 flex h-3 w-full gap-1 overflow-hidden rounded-full bg-muted"
            aria-hidden="true"
          >
            {segments
              .filter((segment) => segment.count > 0)
              .map((segment) => (
                <div
                  key={segment.key}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{
                    width: `${(segment.count / total) * 100}%`,
                    backgroundColor: segment.color,
                  }}
                />
              ))}
          </div>

          <ul className="mt-4 flex-1 space-y-3" aria-label="Resolution outcomes">
            {segments.map((segment) => {
              const percent = total > 0 ? Math.round((segment.count / total) * 100) : 0;
              return (
                <li key={segment.key} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: segment.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{segment.label}</span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                    {formatCount(segment.count)} · {percent}%
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
        <div className="rounded-xl bg-background px-3 py-2">
          <div className="text-xs text-muted-foreground">Involvement</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {involvementRate.formatted}
            </span>
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {formatCount(involvementRate.involved)} threads
            </span>
          </div>
        </div>
        <div className="rounded-xl bg-background px-3 py-2">
          <div className="text-xs text-muted-foreground">Leads captured</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {formatCount(leadsCaptured.value)}
            </span>
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {leadsCaptured.formattedRate}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
