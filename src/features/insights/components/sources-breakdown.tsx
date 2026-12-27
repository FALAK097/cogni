import type { BreakdownItem } from "@/features/analytics/types";

const BAR_COLORS = [
  "var(--chart-1)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-2)",
  "var(--chart-5)",
];

export function SourcesBreakdown({ items }: { items: BreakdownItem[] }) {
  return (
    <section className="rounded-2xl bg-surface-subtle p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-foreground">Conversation sources</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No sources yet.</p>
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
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, Math.min(100, item.percentage))}%`,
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
