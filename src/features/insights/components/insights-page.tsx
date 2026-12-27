import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DashboardAnalytics } from "@/features/analytics/types";
import { getInsightsData } from "@/features/insights/server-fn";
import { INSIGHTS_RANGES, INSIGHTS_QUERY_KEY, type InsightsRange } from "@/features/insights/utils";
import { cn } from "@/lib/utils";

import { SatisfactionChart, ConversationsChart } from "./charts";
import { CsatSummary } from "./csat-summary";
import { FeedbackList } from "./feedback-list";
import { KnowledgeGaps } from "./knowledge-gaps";
import { KpiStrip } from "./kpi-strip";
import { SourcesBreakdown } from "./sources-breakdown";
import { TopQuestions } from "./top-questions";

function RangeControl({
  value,
  onChange,
}: {
  value: InsightsRange;
  onChange: (range: InsightsRange) => void;
}) {
  return (
    <fieldset
      aria-label="Date range"
      className="m-0 inline-flex min-w-0 items-center gap-0.5 rounded-xl border-0 bg-muted p-0.5"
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
              "min-h-11 rounded-lg px-3 text-xs font-medium sm:min-h-8",
              active
                ? "bg-background text-foreground hover:bg-background"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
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
  range,
}: {
  initialData: DashboardAnalytics;
  range: InsightsRange;
}) {
  const navigate = useNavigate();

  const { data, isFetching } = useQuery({
    queryKey: [...INSIGHTS_QUERY_KEY, range],
    queryFn: () => getInsightsData({ data: { range } }),
    initialData,
    placeholderData: keepPreviousData,
  });

  function handleRangeChange(next: InsightsRange) {
    if (next === range) return;
    void navigate({ to: "/insights", search: { range: next } });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Insights
          </h1>
          {isFetching && (
            <Loader2
              className="size-3.5 animate-spin text-muted-foreground"
              aria-label="Refreshing insights"
            />
          )}
        </div>
        <RangeControl value={range} onChange={handleRangeChange} />
      </div>

      <div className="mt-5 space-y-3 sm:space-y-4">
        <KpiStrip kpis={data.kpis} />

        <CsatSummary range={range} />

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1.5fr_1fr]">
          <ConversationsChart data={data.conversationsOverTime} />
          <SatisfactionChart data={data.satisfactionOverTime} />
        </div>

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TopQuestions items={data.topQuestions} />
          </div>
          <SourcesBreakdown items={data.conversationsBySource} />
        </div>

        <FeedbackList items={data.negativeFeedback} />

        <KnowledgeGaps gaps={data.knowledgeGaps} />
      </div>
    </div>
  );
}
