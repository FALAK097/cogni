import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DashboardAnalytics } from "@/features/analytics/types";
import { getInsightsData } from "@/features/insights/server-fn";
import {
  INSIGHTS_RANGES,
  INSIGHTS_QUERY_KEY,
  validCustomDates,
  type InsightsFilter,
  type InsightsRange,
} from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import { SatisfactionChart, ConversationsChart } from "./charts";
import { CsatSummary } from "./csat-summary";
import { FeedbackList } from "./feedback-list";

import { KpiStrip } from "./kpi-strip";
import { SourcesBreakdown } from "./sources-breakdown";
import { TopQuestions } from "./top-questions";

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
      className="m-0 inline-flex min-w-0 items-center gap-0.5 rounded-full bg-muted p-0.5"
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
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
            )}
          >
            {range}D
          </Button>
        );
      })}
    </fieldset>
  );
}

export function InsightsPage({
  initialData,
  filter,
  workspaceId,
}: {
  initialData: DashboardAnalytics;
  filter: InsightsFilter;
  workspaceId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const navigate = useNavigate();

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, workspaceId, filter],
    queryFn: () => getInsightsData({ data: filter }),
    initialData,
  });

  const hasCustomRange = Boolean(filter.from && filter.to);

  function handleRangeChange(next: InsightsRange) {
    setEditing(false);
    if (next === filter.range) return;
    void navigate({ to: "/insights", search: { range: next } });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Dashboard
          </h1>
          {isFetching && (
            <output className="inline-flex items-center">
              <Loader2
                className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="sr-only">Refreshing dashboard</span>
            </output>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <RangeControl value={filter.range} onChange={handleRangeChange} />
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "min-h-11 rounded-full px-3 text-xs font-medium sm:min-h-8",
              hasCustomRange && "bg-muted text-foreground hover:bg-muted",
            )}
            aria-expanded={editing}
            aria-controls="insights-custom-range"
            onClick={() => {
              setInvalid(false);
              setEditing(!editing);
            }}
          >
            Custom
          </Button>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>
          <time dateTime={data.dateRange.start}>{data.dateRange.start}</time> –{" "}
          <time dateTime={data.dateRange.end}>{data.dateRange.end}</time>
        </span>
        <span aria-hidden="true">·</span>
        <span>Workspace time</span>
        {isError && (
          <button
            type="button"
            className="ml-1 min-h-11 text-xs font-medium text-destructive underline sm:min-h-0"
            onClick={() => void refetch()}
          >
            Refresh failed. Retry
          </button>
        )}
      </div>
      {editing && (
        <form
          id="insights-custom-range"
          key={data.dateRange.start + data.dateRange.end}
          className="mt-4 flex flex-wrap items-end gap-3"
          onInput={() => {
            if (invalid) setInvalid(false);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const from = String(values.get("from"));
            const to = String(values.get("to"));
            if (!validCustomDates(from, to)) {
              setInvalid(true);
              return;
            }
            setEditing(false);
            void navigate({ to: "/insights", search: { from, to } });
          }}
        >
          {(["from", "to"] as const).map((name) => (
            <label
              key={name}
              className="grid min-w-0 flex-1 basis-36 gap-1.5 text-xs font-medium text-muted-foreground sm:flex-none sm:basis-auto"
            >
              {name === "from" ? "From" : "To"}
              <input
                required
                type="date"
                name={name}
                defaultValue={name === "from" ? data.dateRange.start : data.dateRange.end}
                className="min-h-11 w-full min-w-0 rounded-lg bg-muted px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm"
              />
            </label>
          ))}
          <Button className="min-h-11" type="submit">
            Apply
          </Button>
          {invalid && (
            <p role="alert" className="w-full text-xs text-destructive">
              Choose dates in order, up to 366 days inclusive.
            </p>
          )}
        </form>
      )}

      <div className="mt-6 space-y-3 sm:space-y-4">
        <KpiStrip kpis={data.kpis} />

        <CsatSummary
          workspaceId={workspaceId}
          filter={{ from: data.dateRange.start, to: data.dateRange.end }}
        />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.5fr_1fr]">
          <ConversationsChart data={data.conversationsOverTime} />
          <SatisfactionChart data={data.satisfactionOverTime} />
        </div>

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
          <SourcesBreakdown title="Conversation status" items={data.conversationsByStatus} />
          <SourcesBreakdown title="Public replies" items={data.conversationsByHandler} />
          <SourcesBreakdown items={data.conversationsBySource} />
        </div>

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          <TopQuestions items={data.topQuestions} />
          <FeedbackList items={data.negativeFeedback} />
        </div>
      </div>
    </div>
  );
}
