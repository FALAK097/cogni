import { useMemo, useState } from "react";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type SortingState,
} from "@tanstack/react-table";

import { BarChart, Sparkles } from "@/components/icons";
import { DataTableSortableHeader } from "@/components/ui/data-table";
import { getAriaSort } from "@/components/ui/data-table-utils";
import { EmptyState } from "@/components/ui/empty-state";
import type { QaQualitySummary, TopicPerformanceItem } from "@/features/analytics/types";
import { cn } from "@/lib/utils";

import { formatCount } from "../utils";

const SENTIMENT_COLORS: Record<string, string> = {
  Positive: "var(--chart-4)",
  Neutral: "var(--chart-5)",
  Mixed: "var(--chart-2)",
  Negative: "var(--destructive)",
};

const topicFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
  columnMeta: {} as { label?: string; align?: "left" | "right"; className?: string },
});

const topicHelper = createColumnHelper<typeof topicFeatures, TopicPerformanceItem>();
const EMPTY_TOPICS: TopicPerformanceItem[] = [];

const topicColumns = topicHelper.columns([
  topicHelper.accessor("label", {
    id: "label",
    header: "Topic",
    cell: ({ row }) => <span className="font-medium text-foreground">{row.original.label}</span>,
    meta: { label: "Topic", className: "min-w-40" },
  }),
  topicHelper.accessor("count", {
    id: "count",
    header: "Volume",
    cell: ({ row }) => {
      const share = Math.round(row.original.percentage);
      return (
        <div className="flex items-center justify-end gap-3 tabular-nums">
          <div
            className="hidden h-2 w-20 overflow-hidden rounded-full bg-muted sm:block"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.max(share > 0 ? 4 : 0, Math.min(100, share))}%` }}
            />
          </div>
          <span className="w-16 text-right text-xs font-medium text-foreground">
            {formatCount(row.original.count)} · {share}%
          </span>
        </div>
      );
    },
    meta: { label: "Volume", align: "right", className: "w-44" },
  }),
  topicHelper.accessor((row) => row.sparkResolutionRate ?? -1, {
    id: "sparkResolutionRate",
    header: "Spark resolution",
    cell: ({ row }) => {
      const rate = row.original.sparkResolutionRate;
      if (rate === null) return <span className="text-xs text-muted-foreground">—</span>;
      return (
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-full px-2 text-xs font-medium tabular-nums",
            rate >= 60
              ? "bg-success-muted text-success-foreground"
              : rate >= 35
                ? "bg-muted text-foreground"
                : "bg-warning-muted text-warning-foreground",
          )}
        >
          {rate}%
        </span>
      );
    },
    meta: { label: "Spark resolution", align: "right", className: "w-36" },
  }),
  topicHelper.accessor((row) => row.avgHelpfulness ?? -1, {
    id: "avgHelpfulness",
    header: "Helpfulness",
    cell: ({ row }) => (
      <span className="text-xs font-medium text-foreground tabular-nums">
        {row.original.avgHelpfulness !== null
          ? `${row.original.avgHelpfulness.toFixed(1)} / 5`
          : "—"}
      </span>
    ),
    meta: { label: "Helpfulness", align: "right", className: "w-28" },
  }),
  topicHelper.accessor("lowScoreCount", {
    id: "lowScoreCount",
    header: "Flagged",
    cell: ({ row }) =>
      row.original.lowScoreCount > 0 ? (
        <span className="inline-flex h-6 items-center rounded-full bg-warning-muted px-2 text-xs font-medium text-warning-foreground tabular-nums">
          {formatCount(row.original.lowScoreCount)}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground tabular-nums">0</span>
      ),
    meta: { label: "Flagged", align: "right", className: "w-24" },
  }),
]);

export function QaQualityCard({ quality }: { quality: QaQualitySummary }) {
  return (
    <section
      aria-labelledby="qa-quality-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="qa-quality-heading" className="text-sm font-semibold text-foreground">
          AI quality scores
        </h2>
        {quality.evaluatedCount > 0 && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {formatCount(quality.evaluatedCount)} evaluated
          </span>
        )}
      </div>

      {quality.evaluatedCount === 0 ? (
        <EmptyState
          mode="inline"
          icon={Sparkles}
          title="No evaluations yet."
          className="min-h-0 flex-1 py-8"
        />
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-background p-3">
              <div className="text-xs text-muted-foreground">Helpfulness</div>
              <div className="mt-1 flex items-baseline gap-1 tabular-nums">
                <span className="text-heading-2 text-foreground">
                  {quality.avgHelpfulness !== null ? quality.avgHelpfulness.toFixed(1) : "—"}
                </span>
                {quality.avgHelpfulness !== null && (
                  <span className="text-xs text-muted-foreground">/ 5</span>
                )}
              </div>
            </div>
            <div className="rounded-xl bg-background p-3">
              <div className="text-xs text-muted-foreground">Grounding</div>
              <div className="mt-1 flex items-baseline gap-1 tabular-nums">
                <span className="text-heading-2 text-foreground">
                  {quality.avgGrounding !== null ? quality.avgGrounding.toFixed(1) : "—"}
                </span>
                {quality.avgGrounding !== null && (
                  <span className="text-xs text-muted-foreground">/ 5</span>
                )}
              </div>
            </div>
            <div className="rounded-xl bg-background p-3">
              <div className="text-xs text-muted-foreground">Low score</div>
              <div className="mt-1 flex items-baseline gap-1 tabular-nums">
                <span
                  className={cn(
                    "text-heading-2",
                    (quality.lowScoreRate ?? 0) >= 20
                      ? "text-warning-foreground"
                      : "text-foreground",
                  )}
                >
                  {quality.lowScoreRate !== null ? `${quality.lowScoreRate}%` : "—"}
                </span>
              </div>
            </div>
          </div>

          {quality.escalationOutcomes.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-muted-foreground">Escalation accuracy</h3>
              <ul className="mt-2 space-y-2">
                {quality.escalationOutcomes.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-foreground">{item.label}</span>
                    <span className="shrink-0 font-medium text-muted-foreground tabular-nums">
                      {formatCount(item.count)} · {Math.round(item.percentage)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {quality.reasonCodes.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-muted-foreground">Top signals</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {quality.reasonCodes.map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex h-6 items-center gap-1 rounded-full bg-background px-2 text-xs text-foreground tabular-nums"
                  >
                    <span>{item.label}</span>
                    <span className="text-muted-foreground">{formatCount(item.count)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function SentimentCard({ quality }: { quality: QaQualitySummary }) {
  const total = quality.sentiment.reduce((sum, item) => sum + item.count, 0);

  return (
    <section
      aria-labelledby="sentiment-heading"
      className="flex flex-col rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="sentiment-heading" className="text-sm font-semibold text-foreground">
          Customer sentiment
        </h2>
        {total > 0 && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {formatCount(total)} threads
          </span>
        )}
      </div>

      {total === 0 ? (
        <EmptyState
          mode="inline"
          icon={BarChart}
          title="No sentiment data yet."
          className="min-h-0 flex-1 py-8"
        />
      ) : (
        <div className="mt-4 space-y-4">
          <div
            className="flex h-3 w-full gap-1 overflow-hidden rounded-full bg-muted"
            aria-hidden="true"
          >
            {quality.sentiment
              .filter((item) => item.count > 0)
              .map((item) => (
                <div
                  key={item.label}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: SENTIMENT_COLORS[item.label] ?? "var(--chart-3)",
                  }}
                />
              ))}
          </div>

          <ul className="space-y-3" aria-label="Sentiment distribution">
            {quality.sentiment.map((item) => {
              const color = SENTIMENT_COLORS[item.label] ?? "var(--chart-3)";
              return (
                <li key={item.label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm text-foreground">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {formatCount(item.count)} · {Math.round(item.percentage)}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${item.percentage > 0 ? Math.max(2, Math.min(100, item.percentage)) : 0}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function TopicsExplorer({ topics }: { topics: TopicPerformanceItem[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "count", desc: true }]);
  const data = useMemo(() => (topics.length > 0 ? topics : EMPTY_TOPICS), [topics]);

  const table = useTable({
    features: topicFeatures,
    columns: topicColumns,
    data,
    getRowId: (row) => row.topic,
    state: { sorting },
    onSortingChange: setSorting,
  });

  return (
    <section
      aria-labelledby="topics-explorer-heading"
      className="rounded-2xl bg-surface-subtle p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="topics-explorer-heading" className="text-sm font-semibold text-foreground">
          Topics explorer
        </h2>
        {data.length > 0 && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {data.length} {data.length === 1 ? "topic" : "topics"}
          </span>
        )}
      </div>

      {data.length === 0 ? (
        <EmptyState
          mode="inline"
          icon={Sparkles}
          title="No classified topics yet."
          className="min-h-0 py-8"
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const meta = header.column.columnDef.meta;
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={
                          header.column.getCanSort()
                            ? getAriaSort(header.column.getIsSorted())
                            : undefined
                        }
                        className={cn(
                          "px-3 py-2 font-medium",
                          meta?.align === "right" ? "text-right" : "text-left",
                          meta?.className,
                        )}
                      >
                        {header.isPlaceholder ? null : (
                          <DataTableSortableHeader
                            label={meta?.label ?? header.id}
                            canSort={header.column.getCanSort()}
                            sorted={header.column.getIsSorted()}
                            onToggleSort={header.column.getToggleSortingHandler()}
                            align={meta?.align}
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-[background-color] duration-150 ease-out hover:bg-background"
                >
                  {row.getAllCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    return (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- cell content is rendered by the table adapter
                      <td
                        key={cell.id}
                        className={cn(
                          "px-3 py-3 align-middle first:rounded-l-xl last:rounded-r-xl",
                          meta?.align === "right" && "text-right",
                          meta?.className,
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
