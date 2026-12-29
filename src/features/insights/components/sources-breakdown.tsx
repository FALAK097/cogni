import { useId } from "react";
import { BarChart } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { BreakdownItem } from "@/features/analytics/types";

const BAR_COLORS = [
  "var(--chart-1)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-2)",
  "var(--chart-5)",
];

export function SourcesBreakdown({
  items,
  title = "Conversation sources",
}: {
  items: BreakdownItem[];
  title?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-xl bg-surface-subtle p-5">
      <h2 id={id} className="text-sm font-semibold text-foreground">
        {title}
      </h2>
      {items.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={BarChart}
          title="No conversations in this period."
          className="min-h-0 pt-4 pb-1"
        />
      ) : (
        <div className="mt-4 space-y-3.5">
          {items.map((item, index) => (
            <div key={item.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm text-foreground">{item.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {item.count} · {Math.round(item.percentage)}%
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${
                      item.percentage > 0 ? Math.max(2, Math.min(100, item.percentage)) : 0
                    }%`,
                    backgroundColor: BAR_COLORS[index % BAR_COLORS.length],
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
