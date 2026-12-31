import { useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Download, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DashboardAnalytics } from "@/features/analytics/types";
import { downloadInsightsCsv } from "@/features/insights/export-csv";
import { getInsightsData } from "@/features/insights/server-fn";
import {
  INSIGHTS_QUERY_KEY,
  INSIGHTS_RANGES,
  INSIGHTS_TABS,
  validCustomDates,
  type InsightsFilter,
  type InsightsRange,
  type InsightsTab,
} from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import {
  InsightsKnowledgeTab,
  InsightsOverviewTab,
  InsightsPerformanceTab,
  InsightsQualityTab,
} from "./insights-tab-panels";

function buildInsightsSearch(nextTab: InsightsTab, nextFilter: InsightsFilter) {
  const base =
    nextFilter.from && nextFilter.to
      ? { from: nextFilter.from, to: nextFilter.to }
      : { range: nextFilter.range ?? 30 };
  return nextTab === "overview" ? base : { ...base, tab: nextTab };
}

function RangeControl({
  value,
  onChange,
}: {
  value: InsightsRange | undefined;
  onChange: (range: InsightsRange) => void;
}) {
  return (
    <fieldset
      aria-label="Date range"
      className="m-0 inline-flex min-w-0 items-center gap-1 rounded-full bg-muted p-1"
    >
      {INSIGHTS_RANGES.map((range) => {
        const active = value === range;
        return (
          <Button
            key={range}
            type="button"
            variant="ghost"
            aria-pressed={active}
            aria-label={`Last ${range} days`}
            onClick={() => onChange(range)}
            className={cn(
              "min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8",
              active
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
            )}
          >
            {range}D
          </Button>
        );
      })}
    </fieldset>
  );
}

function CustomRangeForm({
  fromValue,
  toValue,
  onFromChange,
  onToChange,
  invalid,
  onClearInvalid,
  onInvalid,
  onApply,
}: {
  fromValue: string;
  toValue: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  invalid: boolean;
  onClearInvalid: () => void;
  onInvalid: () => void;
  onApply: (from: string, to: string) => void;
}) {
  function handleAction(values: FormData) {
    const from = String(values.get("from") ?? fromValue);
    const to = String(values.get("to") ?? toValue);
    if (!validCustomDates(from, to)) {
      onInvalid();
      return;
    }
    onApply(from, to);
  }

  return (
    <form
      id="insights-custom-range"
      className="mt-4 flex flex-wrap items-end gap-3"
      onInput={() => {
        if (invalid) onClearInvalid();
      }}
      action={handleAction}
    >
      {(["from", "to"] as const).map((name) => (
        <label
          key={name}
          className="grid min-w-0 flex-1 basis-36 gap-2 text-xs font-medium text-muted-foreground sm:flex-none sm:basis-auto"
        >
          {name === "from" ? "From" : "To"}
          <input
            required
            type="date"
            name={name}
            value={name === "from" ? fromValue : toValue}
            onChange={(event) => {
              if (name === "from") onFromChange(event.target.value);
              else onToChange(event.target.value);
            }}
            className="min-h-11 w-full min-w-0 rounded-xl bg-muted px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
          />
        </label>
      ))}
      <Button className="min-h-11 rounded-full px-4" type="submit">
        Apply
      </Button>
      {invalid && (
        <p role="alert" className="w-full text-xs text-destructive-foreground">
          Choose dates in order, up to 366 days inclusive.
        </p>
      )}
    </form>
  );
}

function InsightsTabBar({
  tab,
  openGapCount,
  onSelect,
}: {
  tab: InsightsTab;
  openGapCount: number;
  onSelect: (next: InsightsTab) => void;
}) {
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % INSIGHTS_TABS.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + INSIGHTS_TABS.length) % INSIGHTS_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = INSIGHTS_TABS.length - 1;
    if (nextIndex === null) return;
    const next = INSIGHTS_TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    onSelect(next.value);
    const tabs =
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  }

  return (
    <div className="-mx-1 mt-4 flex items-center overflow-x-auto px-1">
      <div
        role="tablist"
        aria-label="Insights views"
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted p-1"
      >
        {INSIGHTS_TABS.map((entry, index) => {
          const active = tab === entry.value;
          return (
            <Button
              key={entry.value}
              type="button"
              variant="ghost"
              role="tab"
              id={`insights-tab-${entry.value}`}
              aria-controls="insights-tabpanel"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              onClick={() => onSelect(entry.value)}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-3 text-sm font-medium sm:min-h-8 sm:text-xs",
                active
                  ? "bg-background text-foreground hover:bg-background"
                  : "text-muted-foreground hover:bg-hover-subtle hover:text-foreground",
              )}
            >
              {entry.label}
              {entry.value === "knowledge" && openGapCount > 0 && (
                <span className="ml-1 inline-flex h-6 items-center rounded-full bg-warning-muted px-2 text-xs font-medium text-warning-foreground tabular-nums">
                  {openGapCount}
                </span>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

export function InsightsPage({
  initialData,
  filter,
  tab,
  workspaceId,
  canManage,
}: {
  initialData: DashboardAnalytics;
  filter: InsightsFilter;
  tab: InsightsTab;
  workspaceId: string;
  canManage: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [draftRange, setDraftRange] = useState<{ from: string; to: string } | null>(null);
  const navigate = useNavigate();

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, workspaceId, filter],
    queryFn: () => getInsightsData({ data: filter }),
    initialData,
  });

  const hasCustomRange = Boolean(filter.from && filter.to);

  function handleRangeChange(next: InsightsRange) {
    setEditing(false);
    if (next === filter.range && !hasCustomRange) return;
    void navigate({ to: "/insights", search: buildInsightsSearch(tab, { range: next }) });
  }

  function handleTabChange(nextTab: InsightsTab) {
    if (nextTab === tab) return;
    void navigate({ to: "/insights", search: buildInsightsSearch(nextTab, filter) });
  }

  function handleExport() {
    try {
      downloadInsightsCsv(data);
      toast.success("Insights exported.");
    } catch {
      toast.error("Could not export insights.");
    }
  }

  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-page-title text-foreground">Insights</h1>
          {isFetching && (
            <output className="inline-flex items-center">
              <Loader2
                className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="sr-only">Refreshing insights</span>
            </output>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RangeControl
            value={hasCustomRange ? undefined : filter.range}
            onChange={handleRangeChange}
          />
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8",
              hasCustomRange
                ? "bg-foreground text-background hover:bg-foreground hover:text-background"
                : "bg-muted text-foreground hover:bg-accent",
            )}
            aria-expanded={editing}
            aria-controls="insights-custom-range"
            onClick={() => {
              setInvalid(false);
              if (!editing) {
                setDraftRange({ from: data.dateRange.start, to: data.dateRange.end });
              }
              setEditing(!editing);
            }}
          >
            Custom
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={handleExport}
            className="min-h-11 gap-2 rounded-full px-3 text-xs font-medium sm:min-h-8"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>
          <time dateTime={data.dateRange.start}>{data.dateRange.start}</time> –{" "}
          <time dateTime={data.dateRange.end}>{data.dateRange.end}</time>
        </span>
        <span aria-hidden="true">·</span>
        <span>Workspace time</span>
        {isError && (
          <button
            type="button"
            className="ml-1 min-h-11 text-xs font-medium text-destructive-foreground underline sm:min-h-0"
            onClick={() => void refetch()}
          >
            Refresh failed. Retry
          </button>
        )}
      </div>

      {editing && (
        <CustomRangeForm
          fromValue={draftRange?.from ?? data.dateRange.start}
          toValue={draftRange?.to ?? data.dateRange.end}
          onFromChange={(from) =>
            setDraftRange((prev) => ({ from, to: prev?.to ?? data.dateRange.end }))
          }
          onToChange={(to) =>
            setDraftRange((prev) => ({ from: prev?.from ?? data.dateRange.start, to }))
          }
          invalid={invalid}
          onClearInvalid={() => setInvalid(false)}
          onInvalid={() => setInvalid(true)}
          onApply={(from, to) => {
            setEditing(false);
            void navigate({ to: "/insights", search: buildInsightsSearch(tab, { from, to }) });
          }}
        />
      )}

      <InsightsTabBar
        tab={tab}
        openGapCount={data.knowledgeGaps.counts.open}
        onSelect={handleTabChange}
      />

      <div
        id="insights-tabpanel"
        role="tabpanel"
        aria-labelledby={`insights-tab-${tab}`}
        className="mt-6 space-y-4"
      >
        {tab === "overview" && <InsightsOverviewTab data={data} />}
        {tab === "performance" && <InsightsPerformanceTab data={data} />}
        {tab === "quality" && <InsightsQualityTab data={data} />}
        {tab === "knowledge" && <InsightsKnowledgeTab data={data} canManage={canManage} />}
      </div>
    </div>
  );
}
