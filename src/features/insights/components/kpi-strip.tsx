import type { DashboardAnalytics } from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { formatChangePercent, formatCount } from "../utils";

export type KpiCardItem = {
  label: string;
  value: string;
  suffix?: string;
  meta?: string;
  changePercent?: number | null;
  invert?: boolean;
};

function ChangeValue({
  changePercent,
  invert = false,
}: {
  changePercent: number | null | undefined;
  invert?: boolean;
}) {
  if (changePercent === null || changePercent === undefined || !Number.isFinite(changePercent)) {
    return null;
  }

  const rounded = Math.round(changePercent * 10) / 10;
  if (rounded === 0) {
    return (
      <span
        aria-label="No change from previous period"
        className="text-xs font-medium text-muted-foreground tabular-nums"
      >
        0%
      </span>
    );
  }

  const favorable = invert ? rounded < 0 : rounded > 0;
  const formatted = formatChangePercent(changePercent);
  return (
    <span
      aria-label={`${formatted} from previous period, ${favorable ? "favorable" : "unfavorable"}`}
      className={cn(
        "inline-flex items-center rounded-full px-2 py-1 text-xs font-medium tabular-nums",
        favorable
          ? "bg-success-muted text-success-foreground"
          : "bg-warning-muted text-warning-foreground",
      )}
    >
      {formatted}
    </span>
  );
}

export function KpiGrid({
  items,
  label = "Key metrics",
  columns = 4,
}: {
  items: KpiCardItem[];
  label?: string;
  columns?: 4 | 5;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "grid grid-cols-2 gap-4",
        columns === 5 ? "lg:grid-cols-3 xl:grid-cols-5" : "lg:grid-cols-4",
      )}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-2xl bg-surface-subtle p-6">
          <div className="truncate text-xs font-medium text-muted-foreground">{item.label}</div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span className="text-heading-1 text-foreground tabular-nums">{item.value}</span>
            {item.suffix && (
              <span className="text-sm font-medium text-muted-foreground tabular-nums">
                {item.suffix}
              </span>
            )}
          </div>
          <div className="mt-3 flex min-h-6 flex-wrap items-center gap-2">
            <ChangeValue changePercent={item.changePercent} invert={item.invert} />
            {item.meta && (
              <span className="truncate text-xs text-muted-foreground tabular-nums">
                {item.meta}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

export function OverviewKpiStrip({ kpis }: { kpis: DashboardAnalytics["kpis"] }) {
  const csatMeta =
    kpis.csatScore.total > 0 && kpis.csatScore.average !== null
      ? `${kpis.csatScore.average.toFixed(1)}/5 · ${formatCount(kpis.csatScore.total)}`
      : "No responses";

  const items: KpiCardItem[] = [
    {
      label: "Conversations",
      value: formatCount(kpis.totalConversations.value),
      meta: `${formatCount(kpis.uniqueUsers.value)} visitors`,
      changePercent: kpis.totalConversations.changePercent,
    },
    {
      label: "Spark resolution",
      value: kpis.aiResolutionRate.formatted,
      meta:
        kpis.aiResolutionRate.eligible > 0
          ? `${formatCount(kpis.aiResolutionRate.resolved)} of ${formatCount(kpis.aiResolutionRate.eligible)}`
          : "No eligible threads",
      changePercent: kpis.aiResolutionRate.changePercent,
    },
    {
      label: "Escalation rate",
      value: kpis.escalationRate.formatted,
      meta:
        kpis.escalationRate.eligible > 0
          ? `${formatCount(kpis.escalationRate.escalated)} handed off`
          : "No Spark threads",
      changePercent: kpis.escalationRate.changePercent,
      invert: true,
    },
    {
      label: "Median Spark reply",
      value: kpis.medianAiResponseTime.formatted,
      meta:
        kpis.medianAiResponseTime.samples > 0
          ? `p95 ${kpis.medianAiResponseTime.p95Formatted}`
          : "No samples",
      changePercent: kpis.medianAiResponseTime.changePercent,
      invert: true,
    },
    {
      label: "CSAT",
      value: kpis.csatScore.formatted,
      meta: csatMeta,
      changePercent: kpis.csatScore.changePercent,
    },
  ];

  return <KpiGrid items={items} label="Executive metrics" columns={5} />;
}

export function KpiStrip({ kpis }: { kpis: DashboardAnalytics["kpis"] }) {
  return <OverviewKpiStrip kpis={kpis} />;
}
