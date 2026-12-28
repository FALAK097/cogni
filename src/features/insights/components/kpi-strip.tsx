import type { DashboardAnalytics } from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { formatChangePercent, formatCount } from "../utils";

type KpiItem = {
  label: string;
  value: string;
  suffix?: string;
  meta?: string;
  changePercent: number | null;
  invert?: boolean;
};

function ChangePill({
  changePercent,
  invert = false,
}: {
  changePercent: number | null;
  invert?: boolean;
}) {
  if (changePercent === null || !Number.isFinite(changePercent)) return null;

  const rounded = Math.round(changePercent * 10) / 10;
  if (rounded === 0) {
    return (
      <span
        aria-label="No change from previous period"
        className="inline-flex min-h-5 items-center rounded-md bg-muted px-1.5 text-[11px] font-medium text-muted-foreground tabular-nums"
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
        "inline-flex min-h-5 items-center rounded-md px-1.5 text-[11px] font-medium tabular-nums",
        favorable ? "bg-success-muted text-success" : "bg-tag-bg text-tag-fg",
      )}
    >
      {formatted}
    </span>
  );
}

export function KpiStrip({ kpis }: { kpis: DashboardAnalytics["kpis"] }) {
  const satisfactionResponses = kpis.satisfactionScore.responses;
  const items: KpiItem[] = [
    {
      label: "Conversations",
      value: formatCount(kpis.totalConversations.value),
      changePercent: kpis.totalConversations.changePercent,
    },
    {
      label: "AI resolution",
      value: kpis.aiResolutionRate.formatted,
      meta:
        kpis.aiResolutionRate.eligible > 0
          ? `${formatCount(kpis.aiResolutionRate.resolved)} of ${formatCount(kpis.aiResolutionRate.eligible)} eligible`
          : "No eligible AI conversations",
      changePercent: kpis.aiResolutionRate.changePercent,
    },
    {
      label: "Avg AI reply time",
      value: kpis.avgAiResponseTime.formatted,
      meta: "To completed reply",
      changePercent: kpis.avgAiResponseTime.changePercent,
      invert: true,
    },
    {
      label: "AI feedback",
      value: kpis.satisfactionScore.formatted,
      suffix: satisfactionResponses > 0 ? `/ ${kpis.satisfactionScore.max}` : undefined,
      meta: `${formatCount(satisfactionResponses)} ${satisfactionResponses === 1 ? "rating" : "ratings"}`,
      changePercent: kpis.satisfactionScore.changePercent,
    },
  ];

  return (
    <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-2xl bg-surface-subtle p-4 sm:p-5">
          <div className="truncate text-xs font-medium text-muted-foreground">{item.label}</div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-[28px]">
              {item.value}
            </span>
            {item.suffix && (
              <span className="text-sm font-medium text-muted-foreground tabular-nums">
                {item.suffix}
              </span>
            )}
          </div>
          <div className="mt-2 flex min-h-5 flex-wrap items-center gap-2">
            <ChangePill changePercent={item.changePercent} invert={item.invert} />
            {item.meta && (
              <span className="text-[11px] text-muted-foreground tabular-nums">{item.meta}</span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
